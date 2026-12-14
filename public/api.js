/* Dog CEO API client. */
(() => {
  'use strict';

  const { isBreed, parseBreedList, parseRandomPhoto } = globalThis.MyBestFriend.model;

  const API = 'https://dog.ceo/api';
  const TIMEOUT = 10000;

  async function request(path, { signal, fetcher = globalThis.fetch, cache = 'default' } = {}) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    const timer = setTimeout(abort, TIMEOUT);
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
    try {
      const response = await fetcher(API + path, {
        signal: controller.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        cache,
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error('Dog API request failed');
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('application/json')) throw new Error('Unexpected response type');
      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }

  async function getBreeds(options) {
    return parseBreedList(await request('/breeds/list/all', options));
  }

  async function getRandomPhoto(breed, options) {
    if (!isBreed(breed)) throw new Error('Invalid breed');
    const path = '/breed/' + encodeURIComponent(breed) + '/images/random';
    return parseRandomPhoto(await request(path, { ...options, cache: 'no-store' }));
  }

  globalThis.MyBestFriend = Object.freeze({
    ...globalThis.MyBestFriend,
    api: Object.freeze({ getBreeds, getRandomPhoto }),
  });
})();
