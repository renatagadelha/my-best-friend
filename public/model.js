/* Data validation and storage. Classic script for file:// compatibility. */
(() => {
  'use strict';

  const DEFAULT_NAME = 'My Best Friend';
  const STORAGE_KEY = 'renatagadelha.mybestfriend.v2';
  const MAX_NAME_LENGTH = 40;
  const FONTS = Object.freeze(['handwritten', 'classic', 'modern', 'rounded', 'mono']);
  const COLORS = Object.freeze(['black', 'blue', 'pink', 'green', 'red']);
  const BREED_NAME = /^[a-z]+(?:-[a-z]+)*$/;

  function isBreed(value) {
    return typeof value === 'string' && value.length <= 80 && BREED_NAME.test(value);
  }

  function isPhotoUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return false;
    try {
      const url = new URL(value);
      return url.origin === 'https://images.dog.ceo'
        && !url.username && !url.password && !url.search && !url.hash
        && /^\/breeds\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+\.(?:jpe?g|png|webp)$/i.test(url.pathname);
    } catch {
      return false;
    }
  }

  function parseBreedList(payload) {
    if (payload?.status !== 'success' || !payload.message
      || typeof payload.message !== 'object' || Array.isArray(payload.message)) {
      throw new Error('Invalid breed list');
    }
    const entries = Object.entries(payload.message);
    if (!entries.length || entries.length > 1000
      || entries.some(([breed, sub]) => !isBreed(breed)
        || !Array.isArray(sub) || sub.some((value) => !isBreed(value)))) {
      throw new Error('Invalid breed list');
    }
    return entries.map(([breed]) => breed).sort((a, b) => a.localeCompare(b, 'en'));
  }

  function parseRandomPhoto(payload) {
    if (payload?.status !== 'success' || !isPhotoUrl(payload.message)) {
      throw new Error('Invalid photo URL');
    }
    return payload.message;
  }

  function normalizeName(value) {
    return typeof value === 'string' ? value.trim().slice(0, MAX_NAME_LENGTH) : '';
  }

  function validateCard(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || value.version !== 2 || !isBreed(value.breed) || !isPhotoUrl(value.picture)
      || typeof value.name !== 'string' || value.name.length > MAX_NAME_LENGTH
      || !FONTS.includes(value.font) || !COLORS.includes(value.color)
      || typeof value.savedAt !== 'string') {
      throw new Error('Invalid saved card');
    }
    const date = new Date(value.savedAt);
    if (!Number.isFinite(date.getTime()) || date.toISOString() !== value.savedAt) {
      throw new Error('Invalid saved date');
    }
    return {
      version: 2, breed: value.breed, picture: value.picture,
      name: normalizeName(value.name), font: value.font,
      color: value.color, savedAt: value.savedAt,
    };
  }

  function readCard(storage) {
    const value = storage.getItem(STORAGE_KEY);
    if (value === null) return null;
    return validateCard(JSON.parse(value));
  }

  function writeCard(storage, card) {
    storage.setItem(STORAGE_KEY, JSON.stringify(validateCard(card)));
  }

  function removeCard(storage) {
    storage.removeItem(STORAGE_KEY);
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })
      .format(new Date(value));
  }

  globalThis.MyBestFriend = Object.freeze({
    model: Object.freeze({
      DEFAULT_NAME, STORAGE_KEY, MAX_NAME_LENGTH, FONTS, COLORS,
      isBreed, isPhotoUrl, parseBreedList, parseRandomPhoto, normalizeName,
      validateCard, readCard, writeCard, removeCard, formatDate
    }),
  });
})();
