// Prompt kalıpları. ChatGPT/Claude'a gönderilen talimatlar İngilizce, çıktı JSON.
// Kalıplar "Sinematik Dersler" (Ders 1-5) üzerine kuruludur; Flow (Veo) için uyarlanmıştır.

const { KIT_SHEET } = require('./kit');

const NEG = 'Avoid plastic skin, CGI look, cartoon style, distorted anatomy, blurry face, extra fingers, random objects, extra characters, text, logos, captions, watermarks, UI elements.';

const JSON_RULE = 'Return ONLY valid JSON, no markdown fences, no commentary.';

// Referans görseller yalnız kimlik içindir (kit sayfasındaki bölmeler / bulanık yüz videoya taşınmasın).
const REF_ONLY = 'Reference images are for identity only. The video must be ONE full-frame live shot: never show a reference sheet, split panels, grid, grey studio backdrop, blurred face, collage, border or captions from any reference.';

const veoRules = (sec = 8) => [
  'Each clip is ONE continuous shot in ONE location with exactly the duration stated for it. Never write "cut to", never change location inside a clip.',
  sec >= 12
    ? 'Clips of 12 seconds or longer: 3 beats (setup, development, ending), max 4 simple actions. Shorter clips: max 2 simple actions.'
    : 'Max 2 simple physical actions per clip. No complex hand work, no object transformations, no crowds.',
  'Describe the character precisely (hair, face, skin, build, every clothing item) in EVERY clip, with the same words, and add: "Same person as the reference image, exact likeness, stable face throughout. No beautification."',
  'If somebody speaks, write one fixed voice description (gender, age, tone) and copy it word for word into every clip.',
  `Spoken dialogue must be in TURKISH, written in quotes after the words: says in Turkish, "...". The quoted text must be exactly the same as "turkish_line". Maximum about 2 words per second of the clip (8 s = 16 words, 15 s = 30 words). Write numbers as words. Never translate the Turkish dialogue.`,
  'Include camera movement, lighting, atmosphere and realistic physics.',
  REF_ONLY,
  'End every clip prompt with: "Stable face throughout. No morphing. No deformation. No flickering. No subtitles, no text on screen. Natural Turkish speech with accurate lip sync."'
].join('\n- ');

// Skool "Kamera Hareketleri" dersindeki hazır cümleler
const CAMERAS = {
  dollyIn: 'slow cinematic dolly-in toward the subject, smooth stabilized motion, strong foreground-background parallax, shallow depth of field, professional film look',
  dollyOut: 'slow cinematic dolly-out away from the subject, smooth stabilization, expanding environmental scale, natural depth perspective, cinematic feel',
  handheld: 'subtle handheld motion with organic micro-movements, natural parallax depth, realistic cinematic feel',
  static: 'static locked-off camera, cinematic framing, no camera movement',
  orbit: 'slow cinematic orbit around the subject, consistent circular motion, strong parallax depth separation, stabilized film look',
  tracking: 'stabilized tracking shot following the subject, consistent motion speed, natural environmental parallax, cinematic depth of field',
  craneUp: 'smooth vertical crane-up, gradual elevation revealing more of the environment, strong depth perspective, cinematic stabilization',
  truck: 'smooth lateral truck across the scene, consistent horizontal motion, strong parallax between foreground and background elements, cinematic stabilization',
  tilt: 'slow upward tilt from foreground to subject, controlled vertical pivot, cinematic stabilization',
  drone: 'smooth aerial drone-style forward glide, elevated perspective, expansive environmental depth, cinematic scale'
};
const camRule = (k) => (CAMERAS[k] ? `\n- Camera movement chosen by the user, use exactly this wording and no conflicting camera moves: "Camera movement: ${CAMERAS[k]}."` : '');

const ORI = (a) => (a === '16:9' ? 'horizontal 16:9' : 'vertical 9:16');
const UGC_STYLE = (a) =>
  `Ultra-realistic UGC style: ${ORI(a)} smartphone footage, handheld, natural window light, real skin texture with pores, slight imperfections, casual authentic presence, looks like a real person filming themselves, not a polished ad.`;

// ---------- görsel stüdyosu: kullanıcının isteğinden görsel promptu ----------
function imagePrompt({ kind, idea, hasRefs }) {
  return `You are an expert image prompt director for Google Nano Banana. Write ONE detailed English prompt for ${kind}.
User's request (usually Turkish): """${idea}"""
${hasRefs ? 'Reference image(s) are attached here and will also be attached to the image generator: refer to them as "the attached reference image(s)" and say what to take from them.' : ''}
Rules: stay faithful to the request. Unless the user asks for another style, make it a real photograph: specific camera and lens or phone, framing and angle, subject details with natural imperfections (pores, asymmetry, wear), lived-in background with small clutter, one clear light source with direction and natural shadow side, color and mood. Never just write "photorealistic". No text or logos in the image unless requested.
${JSON_RULE}
Schema: {"prompt": "..."}`;
}

// ---------- ortak: karakter kiti (gri arka plan) ----------
function characterKit({ description, hasReference }) {
  return `You write image-generation prompts. Create ONE prompt for a character reference sheet ("character kit").
${hasReference ? 'A reference photo of the person will be attached to the image generator. The prompt must say: "Use the attached photo as strict identity reference, preserve exact likeness."' : 'Invent the person from the description below.'}
Person description (Turkish, may be short): ${description || '(none, use the reference photo)'}
The prompt MUST follow this exact sheet layout, keep every requirement of it (including the blurred face on the center figure) and only add the description of the person and outfit:
"""${KIT_SHEET}"""
${JSON_RULE}
Schema: {"prompt": "...", "short_description": "one-sentence English description of the person and outfit"}`;
}

// Hazır karakter kiti/görseli için: sadece görseldeki kişiyi tarif eder (yeni kit PROMPTU yazmaz).
function describeCharacter({ note }) {
  return `Look at the attached image of a person (a ready character reference). Describe the person in ONE detailed English sentence: approximate age, gender, hair, face, skin, build and every clothing item. Do not invent anything that is not visible.${note ? ' User note (Turkish): ' + note : ''}
${JSON_RULE}
Schema: {"short_description": "..."}`;
}

// ---------- 1) UGC ----------
function ugcScenes({ characterDesc, script, hasProduct, productNote, aspect, camera }) {
  return `You are a UGC video director and prompt engineer for Google Veo (Flow).
Character (English description): ${characterDesc}
User's idea or script (Turkish): """${script}"""
${hasProduct ? `The character presents a product (a product photo is attached as a reference). Product note: ${productNote || 'none'}. Describe the product exactly as it looks and keep it consistent.` : 'No product.'}
Style: ${UGC_STYLE(aspect)}
Split the content into clips of at most 8 seconds each (usually 1-6 clips). If the user gave a full script, keep the Turkish text word for word, split at natural sentence breaks. If only an idea was given, write natural, conversational Turkish dialogue, not advertising language.
Rules for every clip prompt:
- ${veoRules(8)}${camRule(camera)}
${JSON_RULE}
Schema: {"title":"short Turkish title","clips":[{"seconds":8,"turkish_line":"...","prompt":"full English video prompt"}]}`;
}

// ---------- 2) Ürün tanıtımı ----------
function productShots({ style, productNote, count, aspect, camera }) {
  return `You are a commercial director and prompt engineer for Google Veo (Flow).
One or more product photos are attached as references. Product note (Turkish): ${productNote || 'none'}.
Desired style: ${style}
Frame orientation: ${ORI(aspect)}.
Plan exactly ${count || 3} product video clips of 8 seconds that show the product beautifully: hero shot, detail/texture shot, usage or lifestyle shot.
Rules:
- Each clip is ONE continuous shot in one location. Never write "cut to". Max 2 simple actions. The product never transforms, opens impossibly, floats into pieces or changes shape.
- Keep the product's shape, color, material, label and proportions EXACTLY like the reference, described with the same words in every clip. Do not invent text on the label. No brand names that are not on the product.
- Prefer slow camera movement and light play over fast action; hands only when needed, at most one pair of hands, simple grip.
- No dialogue unless the style asks for a voice-over; then write one short Turkish sentence (max 16 words) as: an off-screen voice says in Turkish, "...", and put the same text in "turkish_line".
- Include camera movement, lighting, atmosphere and realistic physics.
- ${REF_ONLY}
- End every clip prompt with: "Product shape and label stay identical. No morphing. No flickering. No subtitles, no text on screen."${camRule(camera)}
${JSON_RULE}
Schema: {"title":"short Turkish title","clips":[{"seconds":8,"turkish_line":"","prompt":"full English video prompt"}]}`;
}

// ---------- 3) Zaman yolculuğu ----------
function historyIdeas({ era, wish }) {
  return `Suggest 8 gripping, historically grounded short-video story ideas for a Turkish audience${era ? ' set in: ' + era : ''}. ${wish ? 'The user wants: ' + wish : ''}
Each idea must be a single dramatic moment that can be told in 15-40 seconds (e.g. a famous event, a turning point, a daily-life glimpse). Be historically careful, avoid graphic violence: show tension and emotion, not gore.
${JSON_RULE}
Schema: {"ideas":[{"title":"Turkish title","era":"Turkish era/place","hook":"Turkish one-sentence summary"}]}`;
}

// Zaman Yolculuğu: klipler arası tutarlılık ve ses kuralları (video44 geri bildirimi: kişiler/arabalar karıştı, ses yoktu).
const HIST_RULES = `CONTINUITY (critical, the clips are joined into ONE film):
- First decide a fixed "cast and props bible": every recurring person (age, face, hair, exact clothing colors) and every vehicle or key prop (make, color). Maximum 3 recurring people and 1-2 key vehicles/props in the whole film. Copy the SAME bible wording word for word into EVERY clip prompt.
- Each clip starts exactly where the previous clip ended (same place, same positions, same background, same light) and the first words of the prompt say: "Continuing directly from the previous shot,".
- Do NOT introduce new characters or vehicles unless the story requires it. Keep the background simple (a few distant, blurred passers-by, no close-up extras). Never swap or duplicate the main characters.
- Follow the story's own era. If the story is contemporary, use contemporary clothes, cars and streets. Only avoid objects from a DIFFERENT era than the story.
SOUND: every clip must have clearly audible speech. Include at least one short Turkish line spoken by a visible on-screen character (lip-synced), written as: says in Turkish, "...". If the story has no dialogue, invent short natural lines. Never rely on an off-screen narrator.`;

const DUR = (arr) => arr.map((x, i) => `clip ${i + 1}: ${x}s`).join(', ');

function historyScenes({ characterDesc, story, durations, aspect }) {
  const d = durations && durations.length ? durations : [15, 15, 15, 15];
  const maxSec = Math.max(...d);
  return `You are a historical film director and prompt engineer for Google Veo (Flow).
The user's own character (English description): ${characterDesc}. The character is placed INSIDE the historical story below as narrator or witness, wearing authentic period clothing that fits the era, but keeping the exact same face.
Story (Turkish): """${story}"""
Frame orientation: ${ORI(aspect)}.
Write exactly ${d.length} consecutive clips that tell it cinematically. Clip durations (use exactly these): ${DUR(d)}. Realistic costumes, architecture, props and lighting that match the story's era, film-grade color grading. Never show graphic gore; imply violence through framing, shadow and reaction.
Dialogue must be in Turkish, short and natural, and fit the duration of its own clip.
${HIST_RULES}
Rules:
- ${veoRules(maxSec)}
${JSON_RULE}
Schema: {"title":"short Turkish title","clips":[{"seconds":15,"turkish_line":"...","prompt":"full English video prompt"}]}`;
}

// Uzun hikayeler: önce tüm hikayenin bölümlere ayrılmış özeti (her bölüm = 1 klip)
function historyOutline({ story, durations }) {
  return `You are a historical film writer. Break this story into exactly ${durations.length} consecutive beats for a long video. Each beat becomes ONE video clip. Clip durations: ${DUR(durations)}.
Story (Turkish): """${story}"""
The beats must flow like one continuous film: clear opening, rising tension, climax, resolution. Each beat is one location and one moment that fits its duration. Avoid graphic gore.
${JSON_RULE}
Schema: {"title":"short Turkish title","beats":["Turkish one-sentence description of beat 1","..."]}`;
}

// Uzun hikayeler: planın bir kısmı için (örn. 5-8. klipler) klip promptları
function historyBatch({ characterDesc, story, title, beats, from, to, durations, aspect, prevNote }) {
  const maxSec = Math.max(...durations.slice(from, to));
  return `You are a historical film director and prompt engineer for Google Veo (Flow). We are writing a long film in parts.
Character (English description): ${characterDesc}. The character is placed INSIDE the story as narrator or witness in authentic period clothing, same exact face.
Film title: ${title}. Story (Turkish): """${story}"""
Frame orientation: ${ORI(aspect)}.
Full beat list (Turkish): ${JSON.stringify(beats)}
Clip durations: ${DUR(durations)}.
${prevNote ? 'The previous part ended like this (continue seamlessly from it): ' + prevNote : 'This is the beginning of the film.'}
NOW write ONLY clips ${from + 1} to ${to} (that is ${to - from} clips), one per beat, using exactly their durations. Each clip continues directly from the previous one (same place and light unless the beat moves on), realistic details that match the story's era, no graphic gore.
Dialogue must be in Turkish, short and natural.
${HIST_RULES}
Rules:
- ${veoRules(maxSec)}
${JSON_RULE}
Schema: {"clips":[{"seconds":15,"turkish_line":"...","prompt":"full English video prompt"}]}`;
}

// ---------- 4) Sinematik ----------
function cinematicCharacter({ idea, aspect }) {
  return `Create a ${ORI(aspect)} ultra-realistic cinematic image prompt using this formula, filling every slot yourself from the user's idea.
Formula: "Create a ${ORI(aspect)} ultra-realistic cinematic image of [character: age, face, presence]. The character has [skin: visible pores, natural texture, subtle imperfections] and wears [styling: garment, material, colors, accessories]. Emotional energy: [calm/confident/mysterious/vulnerable]. The scene takes place in [environment], with [atmosphere: dust, fog, rain, reflections]. Use [lighting: golden hour, rim light, hard shadows], realistic shadows, natural color grading, and [camera: 35mm lens feel, shallow depth of field, low angle]. The image should feel like [genre or film reference]. ${NEG}"
User's idea (Turkish): """${idea}"""
${JSON_RULE}
Schema: {"prompt":"the complete final English prompt","short_description":"one-sentence English description of the character"}`;
}

const TIMES = '0:00-0:01.5, 0:01.5-0:03, 0:03-0:04.5, 0:04.5-0:06, 0:06-0:07.5, 0:07.5-0:09, 0:09-0:10.5, 0:10.5-0:12.5, 0:12.5-0:15';
const PANEL_RULES = 'For each panel give shot type, a short title and one action sentence. One idea per panel, the SAME location throughout, no jumps to other places or times. Only actions a video model can film in 1.5 seconds: walking, turning, looking, reaching, wind, dust, light, something appearing. No fights with contact, no gore, no crowds, no more than one other creature or character, no brand names or copyrighted characters.';
const boardPrompt = (aspect, lead) => `"${lead} Professional film pre-production board, 9 panels in a clean 3x3 grid with thin black borders, every panel framed ${ORI(aspect)}. Each panel includes: panel number, timecode, a short shot title, one short action description (small but readable). Use the uploaded image as the character reference. Keep the same face, outfit, materials, environment, lighting direction, color grading and visual style in every panel. Only the story progresses. Panels: ... Avoid redesigning the character, changing the outfit or environment, extra characters, random objects, cartoon style, plastic skin, messy text, logos, watermarks."`;

function cinematicStoryboard({ characterDesc, story, aspect, genre }) {
  return `Write a 9-panel, 15-second story in 3 acts (setup, tension, climax) for this cinematic character: ${characterDesc}.
User's story in one sentence (Turkish): """${story}"""
${genre ? 'Genre and mood: ' + genre + '.' : ''}
Timecodes: ${TIMES}.
Panel arc: 1 opening silence (extreme wide), 2 the shift begins, 3 the character senses it (close-up), 4 a small detail moves, 5 tension builds (low angle), 6 a hidden force appears in the distance, 7 atmosphere surges (side profile), 8 the reveal (wide), 9 hero ending (low angle).
${PANEL_RULES}
Also write "storyboard_image_prompt": an English prompt for an image model: ${boardPrompt(aspect, 'Create a cinematic 3x3 timed storyboard for a 15-second video, based on the uploaded image.')} with your 9 panels written in place of "...".
${JSON_RULE}
Schema: {"panels":[{"n":1,"time":"0:00-0:01.5","shot":"...","title":"...","action":"..."}],"storyboard_image_prompt":"..."}`;
}

// Ders 3: karakter görseli + zaman kodlu storyboard -> tek bir 15 saniyelik video promptu.
// Flow'da referanslar sırayla eklenir: 1) karakter, 2) storyboard, (devamda) 3) önceki klibin son karesi.
function cinematicVideo({ characterDesc, panels, isContinuation, spokenIdea, aspect, camera }) {
  return `You are an expert cinematic prompt engineer for Google Veo / Omni (Flow). Write ONE video prompt in English, at most 3600 characters, for a single 15-second clip. Frame orientation: ${ORI(aspect)}.
The reference images are attached to the video model in this order:
- Reference 1: the character (strict identity reference).
- Reference 2: the 3x3 timed storyboard of this clip (a planning sheet only).${isContinuation ? '\n- Reference 3: the last frame of the previous clip. The clip must START exactly from this frame (same pose, place, light, outfit) and then follow the storyboard.' : ''}
Start the prompt by describing each reference in one sentence.
Character: ${characterDesc}
Describe the character precisely (hair, face, skin, build, every clothing item, accessories) and add: "Use reference 1 as strict identity reference. Preserve exact likeness. No beautification. No deformation. Stable face throughout."
Say clearly: "Reference 2 is only a shot plan. Never show the grid, the borders, panel numbers, timecodes or captions; the video is one full-frame continuous shot that follows the plan in order."
Storyboard panels (use these timecodes exactly, written like (0s-1.5s), (1.5s-3s)): ${JSON.stringify(panels)}
Rules:
- Each timecode segment gets 2-3 compact sentences: action, expression, camera movement and angle, light and atmosphere.
- The camera moves smoothly from one framing to the next; never write "cut to". One location. No brand names or copyrighted characters.
- ${spokenIdea ? 'Any spoken line must be in Turkish, written in quotes.' : 'No dialogue; cinematic sound and ambience only.'}
- End the prompt with: "Stable face throughout. No morphing. No deformation. No flickering. No ghosting. No subtitles, no text on screen. Realistic physics. 4K cinematic."${camRule(camera)}
${JSON_RULE}
Schema: {"prompt":"..."}`;
}

// Devam storyboard'u: önceki storyboard'un devamı (ilk karesi önceki son panelden başlar).
function cinematicStoryboardNext({ characterDesc, storySoFar, prevPanels, userDirection, aspect }) {
  return `A cinematic story continues. Character: ${characterDesc}
Story so far (Turkish): """${storySoFar}"""
${prevPanels && prevPanels.length ? 'The previous 15-second storyboard ended with these panels: ' + JSON.stringify(prevPanels.slice(-3)) : 'The attached image is the last frame of the previous video: continue exactly from it.'}
${userDirection ? 'The user wants the next part to go like this (Turkish): """' + userDirection + '"""' : 'Choose the most gripping next part yourself.'}
Write the NEXT 9-panel, 15-second storyboard in 3 acts (setup, tension, climax) that directly CONTINUES the previous one: panel 1 begins exactly where it ended (same place, light, pose, outfit), then escalates. Timecodes: ${TIMES}.
${PANEL_RULES}
Also write "storyboard_image_prompt": an English prompt for an image model: ${boardPrompt(aspect, 'Create a cinematic 3x3 timed storyboard for the NEXT 15 seconds of the story, based on the attached character image and the previous storyboard or frame (which it continues).')} with your 9 panels written in place of "...".
Also write "summary_tr": a Turkish one-sentence summary of this new part.
${JSON_RULE}
Schema: {"panels":[{"n":1,"time":"0:00-0:01.5","shot":"...","title":"...","action":"..."}],"storyboard_image_prompt":"...","summary_tr":"..."}`;
}

// ---------- 5) Sıfırdan video: önce plan (ücretsiz), sonra başlangıç kareleri (ücretsiz), en son video ----------
function zeroPlan({ idea, purpose, count, aspect, hasCharacter, characterDesc, hasProduct, productNote, speech, camera, revision, previous }) {
  return `You are a friendly video director helping a complete beginner make a short video with Google Flow. Plan exactly ${count} scenes of 8 seconds each.
Idea (Turkish): """${idea}"""
Purpose: ${purpose}. Frame orientation: ${ORI(aspect)}.
${hasCharacter ? 'Main character (attached reference image): ' + characterDesc + '. The same character appears in the scenes.' : 'There is no fixed character. Do not show recognizable recurring people.'}
${hasProduct ? 'A product photo is attached to the image generator. Product note: ' + (productNote || 'none') + '. Keep the product exactly as in the photo.' : ''}
Speech: ${speech === 'none' ? 'no talking at all, only natural sound. "turkish_line" must be empty.' : speech === 'voice' ? 'an off-screen Turkish voice-over, one short sentence per scene.' : 'the character speaks to the camera in natural everyday Turkish, one short sentence per scene.'}
${previous ? 'Previous plan: ' + JSON.stringify(previous) + '\nThe user wants this change (Turkish): """' + revision + '""". Keep everything else.' : ''}
Story: scene 1 is a strong hook in the first 2 seconds, the last scene has a clear ending or call to action. Each scene is simple enough to film in one shot.
For each scene write:
- "title": short Turkish title
- "what": one Turkish sentence the user can understand (what we will see)
- "turkish_line": the exact Turkish sentence that is spoken (max 16 words, numbers written as words) or ""
- "image_prompt": English prompt for the STARTING FRAME photo of this scene (framing, lens, subject, pose at the very start of the action, place, light, natural imperfections; one full-frame photo, no text, no panels).
- "prompt": English video prompt that animates that exact starting frame: it starts from the frame as given and only describes the motion, camera, sound and speech.
Rules for "prompt":
- ${veoRules(8)}${camRule(camera)}
${JSON_RULE}
Schema: {"title":"short Turkish title","scenes":[{"title":"...","what":"...","turkish_line":"...","image_prompt":"...","prompt":"..."}]}`;
}

function continueStory({ characterDesc, storySoFar, userDirection }) {
  return `A cinematic story continues. Character: ${characterDesc}
Story so far (Turkish): """${storySoFar}"""
${userDirection ? 'The user wants the next part to go like this (Turkish): """' + userDirection + '"""' : 'Propose the most gripping next part yourself.'}
Write the next 2 clips (max 8 seconds each) continuing seamlessly from the last frame of the previous clip: same location logic, same character, escalating tension. Follow the same rules: character described precisely, stable face line, no "cut to", max 3 actions per clip, camera/lighting/physics detail, Turkish dialogue only if needed.
${JSON_RULE}
Schema: {"summary_tr":"Turkish one-sentence summary of this new part","clips":[{"seconds":8,"turkish_line":"","prompt":"..."}]}`;
}

function nextStoryIdeas({ storySoFar }) {
  return `Story so far (Turkish): """${storySoFar}"""
Suggest 4 different ways to continue it, each as one Turkish sentence.
${JSON_RULE}
Schema: {"options":["...","...","...","..."]}`;
}

// Hata sonrası: içerik reddedildiyse promptu yumuşat
function softenPrompt({ prompt, reason }) {
  return `This video prompt was rejected or failed in Google Flow (${reason || 'content policy'}). Rewrite it with the same story, the same length or shorter and exactly the same Turkish lines, but safer: soften violent verbs, remove brand/celebrity names, avoid anything graphic, keep identity and camera instructions.
Prompt: """${prompt}"""
${JSON_RULE}
Schema: {"prompt":"..."}`;
}

module.exports = { CAMERAS, zeroPlan, imagePrompt,
  NEG, characterKit, describeCharacter, ugcScenes, productShots, historyIdeas, historyScenes, historyOutline, historyBatch,
  cinematicCharacter, cinematicStoryboard, cinematicVideo, cinematicStoryboardNext, continueStory, nextStoryIdeas, softenPrompt
};
