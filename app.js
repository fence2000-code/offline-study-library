const DB_NAME = 'study-shelf';
const DB_VERSION = 1;
const STORE_NAME = 'materials';

const elements = {
  addForm: document.querySelector('#add-form'),
  showAdd: document.querySelector('#show-add'),
  hideAdd: document.querySelector('#hide-add'),
  emptyAdd: document.querySelector('#empty-add'),
  title: document.querySelector('#title-input'),
  course: document.querySelector('#course-input'),
  description: document.querySelector('#description-input'),
  file: document.querySelector('#file-input'),
  formMessage: document.querySelector('#form-message'),
  saveButton: document.querySelector('#save-button'),
  search: document.querySelector('#search-input'),
  list: document.querySelector('#materials-list'),
  empty: document.querySelector('#empty-state'),
  count: document.querySelector('#material-count'),
  storageError: document.querySelector('#storage-error'),
  connection: document.querySelector('#connection-status'),
};

let database;
let objectUrls = [];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local storage.'));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Storage operation failed.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage operation was cancelled.'));
  });
}

function getMaterials() {
  return new Promise((resolve, reject) => {
    const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not read saved materials.'));
  });
}

async function saveMaterial(material) {
  const transaction = database.transaction(STORE_NAME, 'readwrite');
  const done = transactionDone(transaction);
  transaction.objectStore(STORE_NAME).put(material);
  await done;
}

async function removeMaterial(id) {
  const transaction = database.transaction(STORE_NAME, 'readwrite');
  const done = transactionDone(transaction);
  transaction.objectStore(STORE_NAME).delete(id);
  await done;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(size < 10 ? 1 : 0)} ${units[unit]}`;
}

function fileKind(material) {
  const type = material.fileType || '';
  if (type === 'application/pdf' || material.fileName.toLowerCase().endsWith('.pdf')) return ['pdf', 'PDF'];
  if (type.startsWith('video/')) return ['video', '▶'];
  if (type.startsWith('image/')) return ['image', '▧'];
  if (type.startsWith('text/')) return ['text', 'T'];
  return ['file', '↗'];
}

function createCard(material) {
  const card = document.createElement('article');
  card.className = 'material-card';

  const [kind, iconText] = fileKind(material);
  const icon = document.createElement('div');
  icon.className = 'file-icon';
  icon.dataset.kind = kind;
  icon.textContent = iconText;
  icon.setAttribute('aria-hidden', 'true');

  const info = document.createElement('div');
  info.className = 'material-info';
  const title = document.createElement('h3');
  title.className = 'material-title';
  title.textContent = material.title;
  title.title = material.title;
  const course = document.createElement('p');
  course.className = 'material-course';
  course.textContent = material.course;
  info.append(title, course);

  if (material.description) {
    const description = document.createElement('p');
    description.className = 'material-description';
    description.textContent = material.description;
    info.append(description);
  }

  const meta = document.createElement('p');
  meta.className = 'material-meta';
  meta.textContent = `${material.fileName} · ${formatSize(material.fileSize)}`;
  info.append(meta);

  const actions = document.createElement('div');
  actions.className = 'material-actions';
  const openLink = document.createElement('a');
  openLink.className = 'action-button';
  openLink.href = URL.createObjectURL(material.file);
  objectUrls.push(openLink.href);
  openLink.target = '_blank';
  openLink.rel = 'noopener';
  openLink.textContent = '↗';
  openLink.setAttribute('aria-label', `Open ${material.title}`);
  actions.append(openLink);

  const deleteButton = document.createElement('button');
  deleteButton.className = 'action-button delete-button';
  deleteButton.type = 'button';
  deleteButton.textContent = '×';
  deleteButton.setAttribute('aria-label', `Remove ${material.title}`);
  deleteButton.addEventListener('click', async () => {
    if (!window.confirm(`Remove “${material.title}” from your shelf?`)) return;
    deleteButton.disabled = true;
    try {
      await removeMaterial(material.id);
      await renderMaterials();
    } catch (error) {
      showStorageError(error);
      deleteButton.disabled = false;
    }
  });
  actions.append(deleteButton);
  card.append(icon, info, actions);
  return card;
}

async function renderMaterials() {
  const materials = await getMaterials();
  const query = elements.search.value.trim().toLocaleLowerCase();
  const filtered = materials
    .filter((material) => [material.title, material.course, material.description, material.fileName]
      .some((value) => value.toLocaleLowerCase().includes(query)))
    .sort((a, b) => b.createdAt - a.createdAt);

  objectUrls.forEach((url) => URL.revokeObjectURL(url));
  objectUrls = [];
  elements.list.replaceChildren(...filtered.map(createCard));
  elements.count.textContent = String(materials.length);
  elements.empty.hidden = materials.length > 0;
  if (materials.length > 0 && filtered.length === 0) {
    const noMatches = document.createElement('p');
    noMatches.className = 'empty-state';
    noMatches.textContent = 'No materials match that search. Try another title, course, or description.';
    elements.list.append(noMatches);
  }
}

function showStorageError(error) {
  console.error('Study Shelf storage error:', error);
  const message = error?.name === 'QuotaExceededError'
    ? 'This browser is out of space for saved materials. Remove some files or free up browser storage and try again.'
    : `We couldn’t access your saved materials. ${error?.message || 'Please reload and try again.'}`;
  elements.storageError.textContent = message;
  elements.storageError.hidden = false;
}

function setFormVisible(visible) {
  elements.addForm.hidden = !visible;
  if (visible) elements.title.focus();
}

function updateConnectionStatus() {
  const online = navigator.onLine;
  elements.connection.textContent = online ? 'Ready to study offline' : 'You’re offline';
  document.querySelector('.status-dot').style.background = online ? '#79a883' : '#e7a35b';
}

elements.showAdd.addEventListener('click', () => setFormVisible(true));
elements.emptyAdd.addEventListener('click', () => setFormVisible(true));
elements.hideAdd.addEventListener('click', () => setFormVisible(false));
elements.search.addEventListener('input', () => renderMaterials().catch(showStorageError));
elements.addForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  elements.formMessage.textContent = '';
  const file = elements.file.files[0];
  if (!file) {
    elements.formMessage.textContent = 'Choose a file to add.';
    return;
  }

  elements.saveButton.disabled = true;
  elements.saveButton.textContent = 'Saving…';
  try {
    await saveMaterial({
      id: crypto.randomUUID(),
      title: elements.title.value.trim(),
      course: elements.course.value.trim(),
      description: elements.description.value.trim(),
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
      file,
      createdAt: Date.now(),
    });
    elements.addForm.reset();
    setFormVisible(false);
    await renderMaterials();
  } catch (error) {
    elements.formMessage.textContent = error?.name === 'QuotaExceededError'
      ? 'This browser is out of space. Remove files or free up storage, then try again.'
      : `Could not save this file: ${error?.message || 'storage is unavailable'}`;
    console.error('Could not save study material:', error);
  } finally {
    elements.saveButton.disabled = false;
    elements.saveButton.textContent = 'Save to my shelf';
  }
});

window.addEventListener('online', updateConnectionStatus);
window.addEventListener('offline', updateConnectionStatus);
window.addEventListener('beforeunload', () => objectUrls.forEach((url) => URL.revokeObjectURL(url)));

document.addEventListener('keydown', (event) => {
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    elements.search.focus();
  }
  if (event.key === 'Escape' && !elements.addForm.hidden) setFormVisible(false);
});

async function startApp() {
  try {
    if (!('indexedDB' in window)) throw new Error('This browser does not support local file storage.');
    database = await openDatabase();
    await renderMaterials();
    updateConnectionStatus();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch((error) => console.error('Offline app-shell registration failed:', error));
    }
  } catch (error) {
    showStorageError(error);
  }
}

startApp();
