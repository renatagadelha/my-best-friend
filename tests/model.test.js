import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/model.js';
const {
  isBreed, isPhotoUrl, parseBreedList, parseRandomPhoto, normalizeName,
  readCard, writeCard, removeCard, STORAGE_KEY, validateCard, formatDate,
} = globalThis.MyBestFriend.model;

const photo = 'https://images.dog.ceo/breeds/hound-afghan/n02088094_1003.jpg';
const card = {
  version: 2, breed: 'hound', picture: photo, name: 'Snoopy',
  font: 'classic', color: 'blue', savedAt: '2026-12-14T15:01:00.000Z',
};
const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: key => map.delete(key),
  };
};

test('valid breed slugs; rejects paths, empty values and markup', () => {
  for (const value of ['hound', 'german-shepherd']) assert.equal(isBreed(value), true);
  for (const value of ['', '../hound', '<img>', 'hound/afghan', 'hound?foo=bar', null]) {
    assert.equal(isBreed(value), false);
  }
});
test('photo URL must use trusted HTTPS origin and image path', () => {
  assert.equal(isPhotoUrl(photo), true);
  for (const value of [
    'javascript:alert(1)', 'data:image/png;base64,abc', 'http://images.dog.ceo/breeds/hound/a.jpg',
    'https://images.dog.ceo.evil.test/breeds/hound/a.jpg',
    'https://evil.test/breeds/hound/a.jpg',
    'https://user:pass@images.dog.ceo/breeds/hound/a.jpg',
    'https://images.dog.ceo:9999/breeds/hound/a.jpg',
    'https://images.dog.ceo/a.svg',
    'https://images.dog.ceo/breeds/hound/a.svg',
    'https://images.dog.ceo/breeds/hound/a.jpg?tracking=1',
    'https://images.dog.ceo/breeds/hound/a.jpg#x',
  ]) assert.equal(isPhotoUrl(value), false, value);
});
test('valid API breed list produces sorted root breeds', () => {
  assert.deepEqual(parseBreedList({status: 'success', message: {hound: ['afghan'], beagle: []}}), ['beagle', 'hound']);
});
test('rejects malicious and malformed API payloads', () => {
  for (const payload of [
    null, {status: 'error'}, {status: 'success', message: []},
    {status: 'success', message: {}}, {status:'success', message:{'<img src=x onerror=alert(1)>':[]}},
    {status:'success', message:{hound:'afghan'}}, {status:'success', message:{hound:[1]}},
  ]) assert.throws(() => parseBreedList(payload));
});
test('random-photo response must be successful and trusted', () => {
  assert.equal(parseRandomPhoto({status:'success',message:photo}), photo);
  assert.throws(() => parseRandomPhoto({status:'success',message:['photo']}));
  assert.throws(() => parseRandomPhoto({status:'error',message:photo}));
});
test('normalizes whitespace and bounds names without interpreting markup', () => {
  assert.equal(normalizeName(' Snoopy '), 'Snoopy');
  assert.equal(normalizeName('x'.repeat(80)).length, 40);
  assert.equal(normalizeName('<b>Dog</b>'), '<b>Dog</b>');
});
test('browser storage round trip and removal, unrelated data preserved', () => {
  const storage = memoryStorage();
  storage.setItem('unrelated', 'preserve me');
  assert.equal(readCard(storage), null);
  writeCard(storage, card);
  assert.deepEqual(readCard(storage), card);
  removeCard(storage);
  assert.equal(readCard(storage), null);
  assert.equal(storage.getItem('unrelated'), 'preserve me');
});
test('invalid stored JSON, null, schema, date and styles are rejected', () => {
  const storage = memoryStorage();
  for (const raw of ['{bad', 'null', '[]', '{}']) {
    storage.setItem(STORAGE_KEY, raw);
    assert.throws(() => readCard(storage));
  }
  for (const patch of [
    {version:1}, {picture:'https://evil.test/dog.jpg'}, {font:'url(https://evil.test)'}, {color:'invalid'},
    {name:'a'.repeat(41)}, {savedAt:'not a date'}, {savedAt:'2026-02-30T00:00:00.000Z'}, {breed:'../a'},
  ]) assert.throws(() => validateCard({...card,...patch}));
});
test('storage errors propagate to allow UI feedback', () => {
  const fail = () => { throw new Error('Storage unavailable'); };
  const storage = {getItem:fail,setItem:fail,removeItem:fail};
  assert.throws(() => readCard(storage));
  assert.throws(() => writeCard(storage, card));
  assert.throws(() => removeCard(storage));
});
test('formats an ISO timestamp in American English', () => {
  assert.equal(typeof formatDate(card.savedAt), 'string');
  assert.match(formatDate(card.savedAt), /Dec 14, 2026/);
});
