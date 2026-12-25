# Samarqand Strike

Samarqand ko'chalarida 3D onlayn otishma. Brauzerda, kompyuter va telefonda o'ynaladi. O'rnatish kerak emas.

## Nimalar bor

- Onlayn o'yin: WebRTC orqali, har kim o'z internetidan ulanadi. Tezkor qidiruv yoki 5 belgili kod bilan xona. Bir o'yinda 10 kishigacha.
- Botlar: bo'sh joylarni to'ldiradi, uch xil kuch, jamoaviy jang va "har kim o'ziga" rejimi.
- 12 qurol: AK-47, M4A1, SCAR-H, PKM, MP5, UZI, AWP, Nova, USP, Desert Eagle, pichoq, granata.
- CS2 uslubidagi harakat: tezlanish, to'xtash, havoda burilish, otdacha naqshi, yurganda o'q tarqalishi, bir xil sichqoncha sezgirligi.
- Hamma 3D model, tekstura va ovoz kod bilan yaratiladi, tashqi rasm yoki model yo'q.
- Grafika qurilmaga qarab tanlanadi, FPS tushsa tasvir aniqligi moslashadi.

## Ishga tushirish

Node.js o'rnatilgan bo'lsa: `node server.mjs`, keyin http://localhost:8080

## GitHub Pages

Repo sozlamalarida Settings > Pages > Deploy from a branch > main / (root).

## Onlayn haqida

O'yinchilarni PeerJS ning bepul ochiq serveri tanishtiradi, o'yin ma'lumoti esa o'yinchilar orasida yuradi. Xonani ochgan o'yinchi chiqsa, xona yopiladi. Ayrim qattiq cheklangan tarmoqlarda ulanish o'tmasligi mumkin.

## Fayllar

| Fayl | Vazifasi |
| --- | --- |
| js/world.js | xarita, uylar, yorug'lik |
| js/humans.js | odamlar va ularning harakati |
| js/weapons.js | qurollar |
| js/physics.js | to'qnashuv, harakat, botlar yo'li |
| js/game.js | jang, botlar, tarmoq sinxroni |
| js/net.js | internet ulanishi |
| js/main.js | boshqaruv, menyu, FPS |

Kutubxonalar: three.js va PeerJS (MIT), litsenziyalari vendor papkasida.