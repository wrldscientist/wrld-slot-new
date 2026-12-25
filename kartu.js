// Gambar kartu + animasi balik kartu, di-upload sebagai emoji milik bot.
// Butuh: npm install canvas gifenc   (discord.js minimal 14.16)
const { createCanvas } = require('canvas');
const { GIFEncoder, quantize, applyPalette } = require('gifenc');

const SIZE = 128;
const SUIT = { '♠️': ['s', '♠'], '♥️': ['h', '♥'], '♦️': ['d', '♦'], '♣️': ['c', '♣'] };
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const emojis = new Map();

function kotak(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// card = null berarti bagian belakang. scale = lebar kartu (untuk efek balik)
function gambar(ctx, card, scale = 1) {
  ctx.save();
  ctx.translate(SIZE / 2, 0);
  ctx.scale(scale, 1);
  ctx.translate(-SIZE / 2, 0);

  kotak(ctx, 18, 2, 92, 124, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  if (!card) {
    kotak(ctx, 25, 9, 78, 110, 7);
    ctx.fillStyle = '#4b5bd6';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('?', 64, 84);
  } else {
    const simbol = SUIT[card.suit][1];
    ctx.fillStyle = simbol === '♥' || simbol === '♦' ? '#d92c3a' : '#161616';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(card.rank, 43, 35);
    ctx.font = '70px sans-serif';
    ctx.fillText(simbol, 68, 101);
  }
  ctx.restore();
}

function png(card) {
  const cv = createCanvas(SIZE, SIZE);
  gambar(cv.getContext('2d'), card);
  return cv.toBuffer('image/png');
}

function gifBalik(card) {
  const enc = GIFEncoder();
  const cv = createCanvas(SIZE, SIZE);
  const ctx = cv.getContext('2d');

  // [sisi, lebar, lama dalam ms]
  const frames = [
    [null, 1, 250], [null, 0.7, 60], [null, 0.4, 60], [null, 0.1, 60],
    [card, 0.1, 60], [card, 0.4, 60], [card, 0.7, 60], [card, 1, 10000]
  ];
  for (const [sisi, lebar, delay] of frames) {
    ctx.clearRect(0, 0, SIZE, SIZE);
    gambar(ctx, sisi, lebar);
    const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
    const opsi = { format: 'rgba4444', oneBitAlpha: true };
    const palette = quantize(data, 256, opsi);
    const transparentIndex = palette.findIndex(c => c[3] === 0);
    enc.writeFrame(applyPalette(data, palette, 'rgba4444'), SIZE, SIZE, {
      palette, delay, transparent: true, transparentIndex, dispose: 2
    });
  }
  enc.finish();
  return Buffer.from(enc.bytes());
}

const nama = c => `${c.rank}${SUIT[c.suit][0]}`;

// Panggil sekali saat bot online. Emoji yang sudah ada tidak di-upload ulang.
async function siapkanKartu(client) {
  const ada = await client.application.emojis.fetch();
  async function pasang(name, buat) {
    const e = ada.find(x => x.name === name)
      || await client.application.emojis.create({ name, attachment: buat() });
    emojis.set(name, e.toString());
  }
  await pasang('kartu_back', () => png(null));
  for (const suit of Object.keys(SUIT)) {
    for (const rank of RANKS) {
      const c = { rank, suit };
      await pasang(`kartu_${nama(c)}`, () => png(c));
      await pasang(`flip_${nama(c)}`, () => gifBalik(c));
    }
  }
  console.log('🃏 Emoji kartu siap');
}

// Selama emoji belum siap, tampilkan teks biasa
const teks = c => `\`${c.rank}\`${c.suit}`;
const depan = c => emojis.get(`kartu_${nama(c)}`) || teks(c);
const balik = c => emojis.get(`flip_${nama(c)}`) || teks(c);
const tutup = () => emojis.get('kartu_back') || '`??`';

module.exports = { siapkanKartu, depan, balik, tutup, png, gifBalik };
