/* Application UI and orchestration. */
(() => {
  'use strict';

  const { getBreeds, getRandomPhoto } = globalThis.MyBestFriend.api;
  const {
    DEFAULT_NAME, STORAGE_KEY, FONTS, COLORS, isPhotoUrl, normalizeName, readCard,
    writeCard, removeCard, formatDate,
  } = globalThis.MyBestFriend.model;

  const $ = (id) => document.getElementById(id);
  const ui = {
    form: $('dog-form'), breed: $('breed'), name: $('dog-name'), font: $('font'),
    color: $('color'), retry: $('retry'), newPhoto: $('new-photo'), save: $('save'),
    remove: $('remove'), status: $('status'), card: $('card'), photo: $('dog-picture'),
    caption: $('card-name'), photoStatus: $('photo-status'), savedAt: $('saved-at'),
    photoError: $('photo-error'), photoRetry: $('photo-retry'),
  };
  const PLACEHOLDER = './assets/dog-default.svg';
  let breeds = new Set();
  let saved = null;
  let storedData = false;
  let storageAvailable = true;
  let photo = null;
  let photoRequest = null;
  let failedBreed = null;
  let listPending = false;
  let storageWarning = '';

  function status(message, kind = 'info') {
    ui.status.textContent = message;
    ui.status.dataset.kind = kind;
  }

  function updateButtons() {
    const selected = breeds.has(ui.breed.value);
    ui.breed.disabled = listPending || !breeds.size;
    ui.newPhoto.disabled = !selected;
    ui.save.disabled = !storageAvailable || !selected || !photo
      || photo.breed !== ui.breed.value || Boolean(photoRequest);
    ui.remove.disabled = !storageAvailable || !storedData;
    ui.photoRetry.disabled = !failedBreed || Boolean(photoRequest) || listPending;
  }

  function clearPhotoError() {
    failedBreed = null;
    ui.photoError.hidden = true;
    ui.photo.hidden = false;
  }

  function showPlaceholder() {
    photo = null;
    clearPhotoError();
    ui.photo.src = PLACEHOLDER;
    ui.photo.alt = 'Illustration of a dog';
    ui.photo.dataset.photo = 'placeholder';
  }

  function setPhoto(breed, url) {
    clearPhotoError();
    photo = { breed, url };
    ui.photo.src = url;
    ui.photo.alt = 'Photo of a dog of the breed ' + breed;
    ui.photo.dataset.photo = 'loaded';
  }

  function showPhotoError(breed) {
    // A failed image can never be saved or displayed as a successful preview.
    photo = null;
    failedBreed = breed;
    ui.photo.hidden = true;
    ui.photoError.hidden = false;
    ui.photo.src = PLACEHOLDER;
    ui.photo.alt = 'Illustration of a dog';
    ui.photo.dataset.photo = 'placeholder';
    updateButtons();
  }

  function renderCard() {
    ui.caption.textContent = normalizeName(ui.name.value) || DEFAULT_NAME;
    ui.card.dataset.font = FONTS.includes(ui.font.value) ? ui.font.value : FONTS[0];
    ui.card.dataset.color = COLORS.includes(ui.color.value) ? ui.color.value : COLORS[0];
  }

  function renderSaved() {
    ui.savedAt.textContent = saved ? 'Saved on ' + formatDate(saved.savedAt)
      : storedData ? 'Saved card data could not be read.'
        : 'No saved card.';
  }

  function setPhotoPending(pending) {
    ui.photoStatus.hidden = !pending;
    ui.card.setAttribute('aria-busy', String(pending));
  }

  // Verify that the image can load before displaying or saving it.
  function preloadImage(url, signal) {
    return new Promise((resolve, reject) => {
      if (!isPhotoUrl(url)) { reject(new Error('Invalid photo')); return; }
      const image = new Image();
      image.referrerPolicy = 'no-referrer';
      let timer;
      const finish = (error) => {
        clearTimeout(timer);
        image.onload = null;
        image.onerror = null;
        signal.removeEventListener('abort', abort);
        if (error) {
          image.removeAttribute('src');
          reject(error);
        } else resolve();
      };
      const abort = () => finish(new Error('Image load cancelled'));
      if (signal.aborted) { abort(); return; }
      image.onload = () => finish();
      image.onerror = () => finish(new Error('Image failed to load'));
      timer = setTimeout(() => finish(new Error('Image load timed out')), 10000);
      signal.addEventListener('abort', abort, { once: true });
      image.src = url;
    });
  }

  function cancelPhoto() {
    photoRequest?.abort();
    photoRequest = null;
    setPhotoPending(false);
  }

  async function loadPhoto(breed, existingUrl) {
    cancelPhoto();
    showPlaceholder();
    if (!breed) {
      updateButtons();
      return;
    }
    const controller = new AbortController();
    photoRequest = controller;
    setPhotoPending(true);
    status('Loading photo…');
    updateButtons();
    try {
      const url = existingUrl ?? await getRandomPhoto(breed, { signal: controller.signal });
      await preloadImage(url, controller.signal);
      if (photoRequest !== controller) return;
      setPhoto(breed, url);
      status(storageWarning || 'Your photo is ready to personalize.', storageWarning ? 'error' : 'info');
    } catch {
      if (photoRequest !== controller) return;
      showPhotoError(breed);
      status('Unable to load the photo. Try another photo.', 'error');
    } finally {
      if (photoRequest === controller) {
        photoRequest = null;
        setPhotoPending(false);
        updateButtons();
      }
    }
  }

  function populateBreeds(list, selected) {
    const placeholder = new Option('Select a breed', '');
    ui.breed.replaceChildren(placeholder);
    for (const breed of list) {
      const label = breed.replaceAll('-', ' ');
      ui.breed.add(new Option(label.charAt(0).toUpperCase() + label.slice(1), breed));
    }
    ui.breed.value = breeds.has(selected) ? selected : '';
  }

  async function loadBreeds({ retryBreed = null } = {}) {
    if (listPending) return;
    listPending = true;
    ui.retry.hidden = true;
    if (retryBreed) showPlaceholder();
    ui.breed.replaceChildren(new Option('Loading breeds…', ''));
    updateButtons();
    status('Loading breeds…');
    try {
      const list = await getBreeds();
      breeds = new Set(list);
      populateBreeds(list, retryBreed ?? saved?.breed);
      if (retryBreed && breeds.has(retryBreed)) {
        // Request a fresh image, not the URL that previously failed.
        await loadPhoto(retryBreed);
      } else if (!retryBreed && saved && breeds.has(saved.breed)) {
        await loadPhoto(saved.breed, saved.picture);
      } else {
        if (retryBreed) showPlaceholder();
        status(storageWarning || (saved
          ? 'The saved breed is no longer available. Choose another breed.'
          : 'Choose a breed to get started.'), storageWarning ? 'error' : 'info');
      }
    } catch {
      breeds = new Set();
      ui.breed.replaceChildren(new Option('Breeds unavailable', ''));
      ui.retry.hidden = false;
      status('Unable to load breeds. Please try again.', 'error');
      if (saved) {
        // Restore a valid stored image even if the breed API is offline.
        const controller = new AbortController();
        photoRequest = controller;
        setPhotoPending(true);
        updateButtons();
        try {
          await preloadImage(saved.picture, controller.signal);
          if (photoRequest === controller) setPhoto(saved.breed, saved.picture);
        } catch {
          if (photoRequest === controller) showPhotoError(saved.breed);
        }
        finally {
          if (photoRequest === controller) {
            photoRequest = null;
            setPhotoPending(false);
          }
        }
      }
    } finally {
      listPending = false;
      updateButtons();
    }
  }

  function retryPhoto() {
    const breed = failedBreed;
    if (!breed || photoRequest || listPending) return;

    // The error button disappears during loading; keep keyboard focus available.
    if (document.activeElement === ui.photoRetry) ui.status.focus({ preventScroll: true });
    if (breeds.has(breed)) {
      ui.breed.value = breed;
      loadPhoto(breed);
    } else {
      // The breed list may be temporarily unavailable while restoring a saved card.
      loadBreeds({ retryBreed: breed });
    }
  }

  function restore() {
    try {
      // Access to the storage getter itself may throw in restricted contexts.
      storedData = localStorage.getItem(STORAGE_KEY) !== null;
      try {
        saved = readCard(localStorage);
      } catch {
        storageWarning = 'The saved card is invalid. You can delete it or save a new one.';
      }
    } catch {
      storageAvailable = false;
      storageWarning = 'Browser storage is unavailable. You can still personalize your card.';
    }
    if (saved) {
      ui.name.value = saved.name;
      ui.font.value = saved.font;
      ui.color.value = saved.color;
    }
    renderCard();
    renderSaved();
  }

  function save(event) {
    event.preventDefault();
    if (ui.save.disabled || !photo || !breeds.has(ui.breed.value)
      || photo.breed !== ui.breed.value || !FONTS.includes(ui.font.value)
      || !COLORS.includes(ui.color.value)) return;
    const card = {
      version: 2, breed: photo.breed, picture: photo.url,
      name: normalizeName(ui.name.value), font: ui.font.value,
      color: ui.color.value, savedAt: new Date().toISOString(),
    };
    try {
      writeCard(localStorage, card);
      saved = card;
      storedData = true;
      storageWarning = '';
      renderSaved();
      status('Card saved in this browser.', 'success');
    } catch {
      status('Unable to save your card. Check your browser permissions and available storage.', 'error');
    }
    updateButtons();
  }

  function remove() {
    if (!storedData) return;
    try {
      removeCard(localStorage);
      saved = null;
      storedData = false;
      storageWarning = '';
      cancelPhoto();
      ui.form.reset();
      ui.breed.value = '';
      showPlaceholder();
      renderCard();
      renderSaved();
      updateButtons();
      status('Card deleted from this browser.', 'success');
    } catch {
      status('Unable to delete your card.', 'error');
    }
  }

  ui.breed.addEventListener('change', () => loadPhoto(ui.breed.value));
  ui.newPhoto.addEventListener('click', () => loadPhoto(ui.breed.value));
  ui.name.addEventListener('input', renderCard);
  ui.font.addEventListener('change', renderCard);
  ui.color.addEventListener('change', renderCard);
  ui.form.addEventListener('submit', save);
  ui.remove.addEventListener('click', remove);
  ui.retry.addEventListener('click', () => loadBreeds());
  ui.photoRetry.addEventListener('click', retryPhoto);
  ui.photo.addEventListener('error', () => {
    if (photo) {
      showPhotoError(photo.breed);
      status('The photo is unavailable. Try another photo.', 'error');
    }
  });

  showPlaceholder();
  restore();
  loadBreeds();
})();
