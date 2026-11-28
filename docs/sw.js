// Service worker: caches every file of the app on first visit so it works with no internet.
// BUILD-START (written by scripts/build.mjs)
const VERSION = 'e8a8ebbe0c';
const ASSETS = [
 "./",
 "app.js",
 "icons/apple-touch-icon.png",
 "icons/bee.svg",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable-512.png",
 "index.html",
 "manifest.webmanifest",
 "pics/animal.svg",
 "pics/aunty.svg",
 "pics/banana.svg",
 "pics/bark.svg",
 "pics/behind.svg",
 "pics/bell.svg",
 "pics/bench.svg",
 "pics/biscuit.svg",
 "pics/bonding.svg",
 "pics/bottle.svg",
 "pics/bridge.svg",
 "pics/butter.svg",
 "pics/buzz.svg",
 "pics/carrot.svg",
 "pics/castle.svg",
 "pics/chair.svg",
 "pics/chirp.svg",
 "pics/circle.svg",
 "pics/click.svg",
 "pics/clip.svg",
 "pics/clock.svg",
 "pics/cloud.svg",
 "pics/coin.svg",
 "pics/cookie.svg",
 "pics/corn.svg",
 "pics/cousin.svg",
 "pics/crab.svg",
 "pics/crayon.svg",
 "pics/custard.svg",
 "pics/donkey.svg",
 "pics/down.svg",
 "pics/dress.svg",
 "pics/drink.svg",
 "pics/drum.svg",
 "pics/duckling.svg",
 "pics/duster.svg",
 "pics/elbow.svg",
 "pics/elephant.svg",
 "pics/engine.svg",
 "pics/eraser.svg",
 "pics/falling.svg",
 "pics/father.svg",
 "pics/flower.svg",
 "pics/flying.svg",
 "pics/football.svg",
 "pics/forest.svg",
 "pics/friend.svg",
 "pics/garden.svg",
 "pics/giraffe.svg",
 "pics/giving.svg",
 "pics/grass.svg",
 "pics/grasshopper.svg",
 "pics/growl.svg",
 "pics/hiss.svg",
 "pics/honeybee.svg",
 "pics/horn.svg",
 "pics/howl.svg",
 "pics/jacket.svg",
 "pics/jackfruit.svg",
 "pics/jungle.svg",
 "pics/kangaroo.svg",
 "pics/kitten.svg",
 "pics/ladybird.svg",
 "pics/land.svg",
 "pics/leaf.svg",
 "pics/lemon.svg",
 "pics/light.svg",
 "pics/lizard.svg",
 "pics/loving.svg",
 "pics/marigold.svg",
 "pics/marker.svg",
 "pics/meow.svg",
 "pics/monkey.svg",
 "pics/mother.svg",
 "pics/near.svg",
 "pics/nephew.svg",
 "pics/niece.svg",
 "pics/orange.svg",
 "pics/over.svg",
 "pics/parrot.svg",
 "pics/pencil.svg",
 "pics/piano.svg",
 "pics/picnic.svg",
 "pics/pineapple.svg",
 "pics/platform.svg",
 "pics/played.svg",
 "pics/potato.svg",
 "pics/purple.svg",
 "pics/rabbit.svg",
 "pics/rain.svg",
 "pics/ring.svg",
 "pics/river.svg",
 "pics/roar.svg",
 "pics/school.svg",
 "pics/screen.svg",
 "pics/seahorse.svg",
 "pics/shark.svg",
 "pics/short.svg",
 "pics/sibling.svg",
 "pics/sister.svg",
 "pics/sitting.svg",
 "pics/sleep.svg",
 "pics/smiled.svg",
 "pics/snap.svg",
 "pics/sparrow.svg",
 "pics/spider.svg",
 "pics/splash.svg",
 "pics/spoon.svg",
 "pics/spring.svg",
 "pics/square.svg",
 "pics/standing.svg",
 "pics/stone.svg",
 "pics/stripe.svg",
 "pics/sugar.svg",
 "pics/summer.svg",
 "pics/table.svg",
 "pics/taking.svg",
 "pics/tank.svg",
 "pics/throw.svg",
 "pics/thunder.svg",
 "pics/tomato.svg",
 "pics/train.svg",
 "pics/turtle.svg",
 "pics/uncle.svg",
 "pics/under.svg",
 "pics/walking.svg",
 "pics/winter.svg",
 "pics/write.svg",
 "pics/yellow.svg",
 "style.css",
 "words.js"
];
// BUILD-END

const CACHE = 'spelling-bee-' + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('spelling-bee-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./');
      return fetch(req);
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data !== 'version') return;
  // Reply on the channel port when one is given, otherwise to the page that asked.
  const to = (event.ports && event.ports[0]) || event.source;
  if (to) to.postMessage({ version: VERSION });
});
