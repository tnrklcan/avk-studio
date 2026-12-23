// Kulübün karakter kiti: tek 16:9 sayfa, 3 bölme. Ortadaki boy fotoğrafta yüz bulanıktır;
// böylece video/görsel modelleri yüzü yalnız soldaki büyük yakın plandan alır.
const KIT_SHEET = 'Create a character reference sheet of one single person on a neutral grey studio background with soft even studio lighting, photorealistic, one horizontal 16:9 image with exactly three panels side by side, no borders: ' +
  '(1) LEFT HALF: a large close-up head-and-shoulders portrait, head turned slightly to the side (three-quarter view), razor sharp, natural skin with visible pores, neutral expression. ' +
  '(2) CENTER: a full-body front view, head to toe, standing straight, arms relaxed. In this center figure ONLY, the face is completely blurred out: a smooth featureless soft skin-toned blur covering eyes, nose, mouth and facial hair, while the hair, ears, neck and body stay sharp. ' +
  '(3) RIGHT: a full-body back view, head to toe, same pose. ' +
  'Identical person, hair, body proportions, outfit and shoes in all three panels; both full-body figures at the same scale. No text, labels, logos or watermarks.';
const fromPhoto = 'Use the attached photo(s) as strict identity reference: preserve the exact face, hair, skin tone, facial features and age.';

module.exports = { KIT_SHEET, fromPhoto };
