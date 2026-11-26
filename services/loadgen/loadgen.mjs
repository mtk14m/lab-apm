// Générateur de trafic : simule des clients qui parcourent et achètent.
const TARGET = process.env.TARGET_URL ?? 'http://gateway:3000';
const RPS = Number(process.env.RPS ?? 2);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function visit() {
  const products = await (await fetch(`${TARGET}/api/products`)).json();
  if (Math.random() < 0.4) {
    // 5 % des achats visent un produit inexistant, pour avoir quelques 404.
    const productId = Math.random() < 0.05 ? 999 : products[Math.floor(Math.random() * products.length)].id;
    const res = await fetch(`${TARGET}/api/checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ productId, quantity: 1 + Math.floor(Math.random() * 3) }),
    });
    await res.text();
  }
}

console.log(`loadgen -> ${TARGET} at ~${RPS} visits/s`);
for (;;) {
  visit().catch((err) => console.error('visit failed:', err.message));
  await sleep(1000 / RPS);
}
