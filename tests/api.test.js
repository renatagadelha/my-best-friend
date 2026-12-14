import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/model.js';
import '../public/api.js';
const { getBreeds, getRandomPhoto } = globalThis.MyBestFriend.api;

const photo = 'https://images.dog.ceo/breeds/beagle/a.jpg';
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: {'Content-Type':'application/json'},
});

test('request uses HTTPS endpoint, no credentials, no referrer or redirects', async () => {
  const fetcher = async (url, options) => {
    assert.equal(url, 'https://dog.ceo/api/breeds/list/all');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'default');
    return json({status:'success',message:{beagle:[]}});
  };
  assert.deepEqual(await getBreeds({fetcher}), ['beagle']);
});
test('request uses single-image endpoint and checks breed before fetch', async () => {
  const fetcher = async (url, options) => {
    assert.equal(url, 'https://dog.ceo/api/breed/beagle/images/random');
    assert.equal(options.cache, 'no-store');
    return json({status:'success', message:photo});
  };
  assert.equal(await getRandomPhoto('beagle', {fetcher}), photo);
  await assert.rejects(getRandomPhoto('../beagle', {fetcher:() => assert.fail('Unexpected request')}));
});
test('HTTP errors, invalid content type and invalid JSON are rejected', async () => {
  await assert.rejects(getBreeds({fetcher:async()=>json({},500)}));
  await assert.rejects(getBreeds({fetcher:async()=>new Response('<html>bad</html>')}));
  await assert.rejects(getBreeds({fetcher:async()=>new Response('bad',{headers:{'Content-Type':'application/json'}})}));
});
test('aborted request cannot proceed with an active signal', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(getRandomPhoto('beagle', {
    signal:controller.signal,
    fetcher:async (_, {signal}) => {
      assert.equal(signal.aborted,true);
      throw new Error('Aborted');
    },
  }));
});
