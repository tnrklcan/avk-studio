# TODO - AVK Sinema (eski ad: AVK Studio)
**Son güncelleme:** 30 Aralık 2026

## 30 Ara: hata raporu 30-2208 (Windows üyesi, v0.4.0) — v0.4.1 ile yayınlandı
- "Unterminated string in JSON": Claude cevabı yazım bitmeden okunuyordu; her denemede mesaj yeniden gönderilip ücretsiz hak tükeniyordu → `lib/chat.js` artık JSON tamamlanana kadar bekliyor
- Mesaj hakkı bitince açık "hakkınız doldu" uyarısı veriyor (eskiden 30 sn tıklama hatası)
- Sahte sayfayla test edildi; gerçek Claude ile denenmedi
- [ ] Raporu gönderen üyeye güncellemesini söyle

## SABAH NOTU (24 Ara)
- v0.4.0 YAYINDA: 8 dosya, Windows + iki Mac indirme linki çalışıyor. İlk Mac derlemesi GitHub'da boş sunucu olmadığı için düştü, 4. denemede tamamlandı
- Windows üyeleri güncellemeyi otomatik alır; Mac üyeleri programdaki "Yeni sürümü indir" düğmesiyle indirip kurar
- Sizden beklenen: 1 gerçek video denemesi (Sıfırdan Video, 8 sn, 24 kredi). Kredi harcamamak için gerçek video üretmedim
- GitHub'dan ek beceri kurmadım, gerek olmadı
- Test sırasında programın ayar dosyasına sahte kayıtlar yazdım; temizledim (kayıt klasörü varsayılana döndü: Belgeler/AVK Studio). Ayarlar'dan özel klasör seçmiştiyseniz yeniden seçin

## 24 Ara (gece): v0.4.0 — Video Oluşturma + Sıfırdan Video + kredi koruması
- Sol menüde tek "Video Oluşturma" bölümü (`src/video.js`); yeni "Sıfırdan Video" sihirbazı: fikir → karakter → plan (ücretsiz) → başlangıç kareleri (ücretsiz) → video
- Kredi koruması: onay penceresi, "önce 1 klip dene", cümle uzunluğu kontrolü, Flow'dan indirilen videoyu klip yapma, model/süre üretimden önce doğrulanır (`lib/flow.js`, `lib/clips.js`)
- Sinematik: kamera hareketi + tür seçimi (Skool dersi), Devam serileriniz, eldeki videoya devam; animasyona 11 yeni konsept
- Kredisiz testler: `test/ui-video.js`, `test/diag-resume-ui.js`, `test/diag-video-real.js` (gerçek ChatGPT + Flow, "Oluştur"a basılmadan)
- [ ] Gerçek video üretimi yeni sürümde denenmedi (kredi onayı gerekir): 1 adet "Sıfırdan Video" 8 sn (24 kredi); Veo Lite seçeneği de denenmedi (10 kredi)
- [ ] Windows'ta denenmedi; üyelere duyuru yazılacak

## 24 Ara: karakter kiti 3 bölmeli sayfa
- Solda yakın plan, ortada önden boy (yüz bulanık), sağda arkadan boy → `lib/kit.js` (görsel stüdyosu + video modları aynı düzen). Stüdyoda test edildi; video modlarındaki kit denenmedi
- Kite isteğe bağlı boy (cm) ve kilo (kg) alanı eklendi (görsel stüdyosu; 160 cm/85 kg testi geçti)

## 23-24 Ara: Görsel Oluşturma stüdyosu + açık tema (v0.4.0)
- 10 araç: sıfırdan, karakter kiti, yeni karakter, sahne, ürün, düzenle, 4K, kamera açıları, gerçek fotoğrafa yerleştir, birleştir + Görsellerim galerisi → `lib/studio.js`, `src/image.js` (promptlar Skool Bölüm 2)
- Açık tema, VoiceStudio tarzı üst çubuk/sol menü → `src/styles.css`, `src/app.js` (topbar, viewHome); kapaklar `assets/art/img-*.jpg`
- Flow görselleri 2K; 4K bu hesapta kilitli, 4K büyüt aracı yerelde 4096'ya tamamlar
- Referans yüklemede ~90 sn gereksiz bekleme düzeltildi (`lib/flow.js`)
- Testler: `test/diag-studio.js` (gerçek Flow, tüm araçlar geçti), arayüzden 1 uçtan uca üretim geçti. Sürükle-bırak elle denenmedi
- [x] v0.4.0 olarak yayınlandı
**Devam eden iş:** v0.3.3 yayında (17 Ara, 8 dosya); B Sirin güncelleyecek, üyelere duyuru paylaşılacak.

## 17 Ara: Mac'te "İndirme sayfasını aç" düğmesi çalışmıyordu (B Sirin raporu 17-1518)
- Sebep: web adresi `shell.openPath` ile açılıyordu → `main.js` (files.openDir) artık `openExternal`; düğme "Yeni sürümü indir" oldu, DMG'yi doğrudan indirir. v0.3.3 commit + etiket gönderildi (Actions run 50056678336)
- [x] v0.3.3 YAYINDA (17 Ara; Intel Mac derlemesi GitHub yoğunluğundan 3. denemede bitti)
- [ ] B Sirin güncel sürümü direkt linkten indirsin: https://github.com/tnrklcan/avk-studio/releases/latest/download/AVK-Sinema-Mac-arm64.dmg

## 16 Ara: UGC/Zaman Yolculuğu yüklenen görsel artık doğrudan kullanılır (kit üretimi isteğe bağlı kutu) → `src/app.js` characterStep; v0.3.2'ye girecek

## 16 Ara: Kaldığı yerden devam (v0.3.2)
- Ana sayfada "Yarım kalan işleriniz"; biten klipler yeniden üretilmez (`klip-durumu.json`), yarıda kesilen klip yeniden üretilir → `lib/pipeline.js`, `main.js` (draft.*), `src/app.js`
- Animasyonda kayıt senaryo seçildikten sonra başlar. Testler geçti (kredisiz): `test/diag-resume.js`, `test/diag-resume-ui.js`
- [x] v0.3.2 YAYINDA (16 Ara, 8 dosya; Mac derlemeleri GitHub yoğunluğundan tekrar başlatıldı). Duyuru görseli: `AVK Skool/Görseller/avk-sinema-guncelleme-v032.png`

## 15 Ara: Flow yeni ana sayfa (düzeltildi, v0.3.2)
- Hata raporu 15-2306: "Yeni proje düğmesi bulunamadı". Sebep: Flow ana sayfası değişti, düğme "Projeler" sekmesi altında → `lib/flow.js` (openProject + connect). Kredisiz test: proje açıldı + görsel ayarı geçti.
- ChatGPT "oturum açık değil" (23:04) hata değil: üye o an çıkış yapmıştı, sonra girdi.
- [x] v0.3.2 YAYINDA (16 Ara, 8 dosya; Mac derlemeleri GitHub yoğunluğundan tekrar başlatıldı). Duyuru görseli: `AVK Skool/Görseller/avk-sinema-guncelleme-v032.png`

## 14 Ara: kurulum testi 9:16 hatası (v0.3.1 YAYINDA, 8 dosya tek sürümde)
- Üye B Sirin, v0.3.0: "9:16 seçeneği bulunamadı". Sebep: `selfTest` 9:16'yı yalnız düğme olarak arıyordu; görsel modunda açılır menü → `lib/flow.js`. Test: `test/diag-selftest.js` (2× geçti, kredisiz)
- [ ] B Sirin güncelleyip tekrar denesin

## 13 Ara: v0.3.0 (YAYINDA, 3 platform derlemesi başarılı, 8 dosya tek sürümde)
- Flow: görselde Nano Banana 3 seçilir (ayar menüsü "0 kredi" gösterdi); görselde en-boy artık açılır menü; medya sekmeleri `role=tab` → `lib/flow.js`
- Yeni arayüz (Yeni-Stil paleti, Poppins): logo animasyonlu açılış, sol menü, görselli kartlar, yeni giriş ekranı, yeni uygulama ikonu → `src/`, `assets/art/`, `src/brand.js`
- Kredisiz testler geçti: `test/diag-image.js`, `test/diag-attach.js <görsel>`; ekran görüntüleri `test/shot.js`
- [ ] Üyelere duyur
- [ ] Kredi onayıyla 1 gerçek görsel + 1 video testi (video indirme yeni Flow'da denenmedi)
- [ ] İsteğe bağlı: indirme sayfası (docs/) yeni stile geçsin

## Yapıldı
- Program (Electron): giriş, otomatik Flow/ChatGPT bağlantısı (kalibrasyonsuz), 4 mod, Videolarım (silme + toplu render), bildirimler, geri/adım gezinme, dikey/yatay seçimi → `AVK-Studio/` (main.js, lib/, src/)
- Supabase (giriş, üye listesi, CSV içe aktarma, admin) → `supabase/schema.sql`, `config.json`. Admin: aivideokulubu@gmail.com
- Sinematik: storyboard görseli, karakter + storyboard referansı (Flow kütüphanesinden), 15 sn video, devam storyboard'u (öncekinin devamı), Render (yumuşak geçiş)
- Gömülü Chromium (Mac), Windows'ta Edge; ffmpeg gömülü
- GitHub: `github.com/tnrklcan/avk-studio`, otomatik derleme + yayın (etiket `v*` gönderilince)
- İndirme sayfası: https://tnrklcan.github.io/avk-studio/ (docs/)
- Direkt linkler: `.../releases/latest/download/AVK-Sinema-Windows.exe`, `AVK-Sinema-Mac-arm64.dmg`, `AVK-Sinema-Mac-x64.dmg`
- Üye kılavuzu → `AVK-Studio/AVK Sinema Kurulum Kilavuzu.md`
- Yeni ikon (logodaki turuncu play), ad "AVK Sinema"

## 16 Kas düzeltmeleri (v0.1.4, YAYINDA)
- v0.1.3 (yayında): config.json kurulum paketine eklendi (Windows'ta "config.json eksik" hatası)
- Flow'da aynı referans görsel tekrar yüklenmiyor, "Yüklemeler"den seçiliyor → `lib/flow.js` (addUploaded)
- Video yakalama yeniden yazıldı: Flow ızgarasında video `<video>` değil `flow-video-tile` küçük resmi; yeni karo bulunup tıklanır, "Medyayı indir > 720p" ile indirilir (404 ve "bitti ama program bekliyor" hataları) → `lib/flow.js`
- ChatGPT ücretsiz tek görsel: ilk görsel gönderilir + uyarı notu; teknik hata metinleri sadeleştirildi → `lib/chat.js`, `main.js` (friendly), `src/app.js` (freeNote)
- Hazır karakter kiti: yeni kit üretilmez, sadece görsel tarif edilir (describeCharacter) → `lib/templates.js`, `src/app.js`
- Zaman Yolculuğu: klipler 15 sn; uzunluk açılır menü (15 sn-15 dk + özel saniye); 15 sn parçalara bölme + son klip kalanı (planClips); 5+ klipte önce özet sonra 4'erli gruplar → `src/app.js`, `lib/templates.js`
- Klip inceleme ekranında toplam süre + kredi tahmini (15 sn ≈ 60 kredi), 8+ klipte onay
- Hazır karakter kiti: buton "İleri", ChatGPT/Flow açılmadan doğrudan sonraki adım (not kutusu karakter tarifi olur) → `src/app.js` characterStep

## 16 Kas: Mac "damaged" hatası (YAYINDA, sayfa güncellendi)
- Bir Mac üyesi "AVK Sinema is damaged and can't be opened" hatası aldı (DMG + program). Sebep: Mac build imzasız (`package.json` mac `identity: null`, Apple imzası/notarization yok); internetten inen imzasız program karantinaya alınır, Apple çipli Mac "damaged" der. Dosya bozuk değil. Hata resimleri: `AVK-Studio Hatalar/`
- Çözüm talimatı: Applications'a sürükle, Terminal'de `xattr -cr /Applications/AVK\ Sinema.app`, yeniden aç. DMG açılmazsa DMG'ye de `xattr -cr`.
- Talimat eklendi → `docs/index.html` (yeni kutu), `AVK Sinema Kurulum Kilavuzu.md` (3. adım). GitHub'a gönderildi (commit d6ae51f).

## 17 Kas: v0.1.5 (YAYINDA, commit 539bbea)
- Üyelerden gelen hata1 (zaman aşımı, muhtemelen Windows) ve hata2 (Mac, Flow bağlantısında takılma) → `AVK-Studio Hatalar/`. Kesin neden bilinmiyor.
- Hata kutusuna "Hata raporunu kopyala" düğmesi (sürüm, sistem, tarayıcı, son adımlar) → `main.js` (report), `preload.js`, `src/app.js` (errBox)
- Zaman aşımı mesajına "Son adım" eklendi → `main.js`
- Flow bağlantısı: 3 dk bekleme, 45 sn/2 dk sonra yardım yazısı, "Vazgeç" düğmesi, hangi tarayıcının açıldığı logda → `lib/flow.js`, `lib/browser.js`, `src/app.js`
- video44 geri bildirimi (Zaman Yolculuğu 15+15: geçiş kötü, ses yok, kişiler/arabalar karıştı, 29 sn): geçiş hayalet görüntü yapıyordu → çapraz geçiş kaldırıldı, kesintisiz bağlama, süre kaybı yok → `lib/stitch.js`; prompta karakter/araç "kimlik listesi", önceki klibin devamı, her klipte Türkçe konuşma, hikayenin kendi dönemi kuralları → `lib/templates.js` (HIST_RULES)
- Ayarlar'a "Şifre değiştir" (mevcut şifre doğrulanır) → `lib/supabase.js`, `main.js`, `src/app.js` (passwordBox). Gerçek hesapla denenmedi
- Sıradaki: üyelerden "Hata raporunu kopyala" raporu iste; Mac üyeler yeni DMG'yi elle indirmeli (imzasız)

## 18 Kas: Manuel üye ekleme (yerelde, v0.1.6'ya DAHİL EDİLMEDİ)
- Yönetici paneline "Manuel ekle" sekmesi: e-posta + isim yazılıp tek üye eklenir; mevcut `admin_import` (deactivateMissing=false) kullanılır, Supabase değişikliği yok → `src/app.js` (viewAdmin)
- Kullanıcı denedi, "olmuş" dedi. Üyeler görmesin diye acele yok; sonraki sürümle (v0.1.6) yayınlanabilir

## 20 Kas: v0.1.6 (YAYINDA)
- Bir üye karakter kiti oluştururken "Bad control character in string literal in JSON" hatası aldı (hata resmi: `AVK-Studio Hatalar/claude-sorunu.png`). Sebep: ChatGPT cevabındaki JSON metni içinde gerçek satır sonu/sekme vardı. Çözüm: okunamazsa kontrol karakterleri kaçışlanıp yeniden denenir → `lib/chat.js` (extractJson, fixJsonStrings)
- Sürüm 0.1.6, etiket `v0.1.6` gönderildi, GitHub derlemesi başarılı. Gerçek hesapla denenmedi, sadece örnek metinle test edildi
- Yalnızca `lib/chat.js` + `package.json` yayınlandı; "Manuel ekle" sekmesi (`src/app.js`) hâlâ yayınlanmadı

## 24-25 Kas: v0.1.7 (YAYINDA)
- GitHub'da Mac arm64 derlemesi 2 kez "runner bulunamadı" (GitHub kapasite sorunu, kod değil) ile düştü. Çözüm: arm64 DMG kullanıcının Mac'inde derlendi (`npx electron-builder --mac --arm64 --publish never`), `gh release upload` ile yüklendi, `gh release edit --draft=false --latest` ile yayınlandı. Tekrar olursa aynı yol
- Bir üye (hata resmi: `AVK-Studio Hatalar/Ekran Resmi 2026-11-23 20.57.18.png`) önceki karakter görselini referans verip yeni karakter üretti; Flow üretti ama AVK "Flow zaman aşımı: sonuç gelmedi" dedi, işlem takıldı. Kesin neden bilinmiyor (gerçek hesapla denenmedi)
- Düzeltme → `lib/flow.js`: görsel yakalama `data:` adreslerini de sayar, en az 256 px, aynı görselin farklı boyut adresi "yeni" sayılmaz (SNAP, seenBase); indirme başarısızsa sayfa oturumuyla yedek deneme (download); zaman aşımında "Teşhis: sayfada X görsel" satırı loga yazılır
- "Manuel ekle" sekmesi (`src/app.js`) bu sürümle yayınlandı
- Üyeye geçici çözüm: Flow'dan görseli elle indirip hazır görsel yolunu kullanmak
- Başka üyelerin "indirme hatası" resmi henüz gelmedi; gelirse `AVK-Studio Hatalar/`'a atılacak

## 25 Kas: video üretiminde 1 saat takılma (v0.1.8, YAYINDA)
- Üye storyboard sonrası "Flow: video üretiliyor" ekranında 1 saat kaldı (hata resmi: `AVK-Studio Hatalar/Screenshot_3.png`). Sebep: bekleme döngüsündeki sayfa sorguları süresiz bekleyebiliyordu (ör. Flow uyarı penceresi açınca), 12 dk sınırı hiç işlemedi; "Durdur" da üretim sırasında çalışmıyordu
- Düzeltme: sorgulara 20 sn sınır (guard), genel bekçi (12 dk + 6 dk sonra kesin hata), Durdur üretim sırasında anında çalışır, sitenin uyarı pencereleri otomatik kapanır, video zaman aşımında otomatik yeniden üretim yok (boşa kredi) → `lib/flow.js`, `lib/browser.js`, `lib/pipeline.js`
- v0.1.8 yayınlandı (25 Kas), 3 platform derlemesi başarılı. Gerçek üretimle denenmedi

## 25 Kas: Windows üyesi Flow'a bağlanamıyor (v0.1.9, YAYINDA)
- Hata resmi: `AVK-Studio Hatalar/78ED79AB-81CE-4D6B-BF79-54705CB5CE72.JPG`. Windows, giriş tamam, "Yeni proje"ye basılıyor ama proje sayfası 30 sn'de açılmıyor ("Sayfada beklenen öğe görünmedi (Son adım: Flow: yeni proje açılıyor...)"). Mac'te aynı adım çalışıyor
- Tahmin: ilk kez Flow kullanana çıkan karşılama/şartlar penceresi. Düzeltme → `lib/flow.js` openProject: 60 sn boyunca onay düğmelerine (Kabul/Anladım/Devam/Got it...) basar, 20 sn sonra "Yeni proje"yi tekrar dener; açılmazsa hata adres + pencere metnini yazar (PROJECT_OPEN)
- Ayrıca: oturum yokken flow.google.com artık /about tanıtım sayfasına gidiyor; program girişe yönlendiriyor → `lib/flow.js` connect (isAbout, LOGIN_URL)
- Mac'te test edildi (bağlantı + selfTest OK). Windows'ta denenmedi

## 29-30 Kas: Animasyon modu (eski adı Çöp Adam Animasyonu) (v0.2.0, YAYINDA)
- Video: "Gemini 4 Hydrogen ile İstediğin Konseptte Çöp Adam Animasyonu Yap" + `promptlar-ai-video-studio.pdf` (ana prompt → `assets/cizgi-prompt.txt`)
- Akış: Konsept (PDF'teki 11 + kendi) / dil / format (yatay-Shorts, varsayılan yok) / süre → Gemini 10 fikir (⭐ editör seçimi) → A/B senaryo (düzenlenebilir, değişiklik iste) → seslendirme (Gemini TTS veya kendi MP3/WAV/M4A) → Gemini HTML animasyon → program kareleri çizip MP4 yapar → `src/app.js` (wAnim), `main.js` (anim.*), `lib/aistudio.js`, `lib/anim.js`
- Bağlantı: tarayıcı otomasyonu (kullanıcı seçti; API anahtarı yok), aynı Chrome profili/Google hesabı. Flow kredisi harcamaz
- AI Studio dersleri: uzun mesajlar ekrandan çıkınca içerik boşalır (işaret yerine mesaj sırası kullanılır); HTML kod bloğu önizlemeye döner, metin sayfadan kalkar → "Download code" düğmesiyle indirilir; "Drive'a kaydet" penceresi "Temporary chat" ile kapatılır; TTS: generate-speech > "The Master Storyteller" örneği, tek blok, Run, Download (WAV, ~600 karakterlik parçalar)
- Entegrasyon sözleşmesi (prompta eklenir): window.DURATION, renderAt(t), AVK.canvas/ready/renderBed (müzik+efekt). Kod hatasında Gemini'ye otomatik düzelttirme (en fazla 2 kez)
- Test (Mac): Shorts 34 sn "Onbaşı Wojtek" uçtan uca başarılı → `AVK-Studio Test/Cop Adam Animasyonu/`. Gemini ~5 dk kodladı, render 20 sn. İlk denemede Gemini kodunda hata çıktı; otomatik düzeltme döngüsü gerçek akışta henüz denenmedi
- Windows'ta ve yatay (16:9) uzun videoda denenmedi
- 29 Kas akşam, kullanıcı geri bildirimi "çöp adam çizgileri karakterlere karışmış": sebep Gemini kodunda fill→clip→yeni yol→restore→stroke hatası (kafalarda kaymış halka). Kalıcı çözüm `assets/canvas-guard.js` (HTML başına eklenir, clip yolunu restore sonrası geri yükler) + prompta çizim kuralları 5-9 (opak karakter, iç içe geçme yok, yazı yüz örtmez, altyazı yok)
- Kullanıcının eklediği eğitim videosundan (Build/New App yöntemi) eklenenler: ses MP3'ü Gemini'ye yüklenir ("seslendirme" yazısıyla), seslendirmede konuşmacı (Koda, Tova...) + stil (Narration...) seçimi, "Acknowledge" medya onayı otomatik
- Görsel kalite kontrolü: bitmiş videodan 8 kare (kontrol-kareleri.jpg) Gemini'ye gösterilir, kusur varsa bir kez düzelttirilir (ilk sürüm "-ilk-surum.mp4" olarak saklanır). Üretim mantığı `lib/anim.js` make()
- 29 Kas gece: kullanıcı "fikri 2 kez seçtiriyor" + AI Studio "Failed to generate content: service is unavailable" bildirdi. Sebep Google tarafı yoğunluk; program hatayı tanımıyordu. Çözüm `lib/aistudio.js` BUSY_RE + ask() 30/60/120 sn bekleyip otomatik tekrar; hata kutusu fikir listesinin üstünde. Gerçek yoğunlukta test edildi, 2 kez otomatik kurtardı
- Test 2: "Mirketleri Kandıran Kuş" Shorts 30 sn, uçtan uca başarılı (QA 2 kusur düzeltti, toplam ~11 dk)

## 30 Kas: Windows üyeleri "Sayfada beklenen öğe görünmedi" (yerelde, v0.3.2)
- Hata resmi: `AVK-Studio Hatalar/Ekran görüntüsü 2026-11-30 201037.png` (Hakan Kurt, Windows, kurulumda "Flow: yeni proje açılıyor"; 3 kez). Başka üye: "Flow: video ayarları yapılıyor" adımında aynı hata
- Mac'te aynı adımlar sorunsuz (test/diag-flow.js, kredi harcamaz). Kesin neden bilinmiyor; tahmin: Flow'un yeni tanıtım/bilgi penceresi düğmelerin üstünü kapatıyor ya da yavaş bilgisayar
- Düzeltme → `lib/flow.js`: dismissPopups (pencereleri kapatır), proje sayfasında yazı kutusunu 90 sn bekler, ayar düğmesini 45 sn bekler + 4 deneme; hata olursa açık pencere metni + pencere boyutu mesaja eklenir (pageHint)
- Hata bildir özelliği: üst menüde "⚠️ Hata bildir" + hata kutusunda "Hata raporu dosyası kaydet" → masaüstüne `AVK-Hata-Raporu-<tarih>.zip` (rapor.txt: sürüm/sistem/ekran, üyenin notu, tüm hata raporları + sayfa özeti, son 500 adım; hata anındaki tarayıcı ekran görüntüleri, en fazla 8). Kayıtlar `<userData>/logs/` (avk-kayit.txt, hatalar.txt, 1 MB sınır), e-postalar [e-posta] ile gizlenir → `lib/diag.js`, `main.js` (report.save, diag.error), `lib/browser.js` (openPages), `src/app.js` (reportBox), `src/styles.css` (.modal)
- Üye ZIP gönderince: zip'i `AVK-Studio Hatalar/`'a koy, rapor.txt + ekran-*.jpg incelenir
- Animasyon 3 dk şikayeti (Windows üyesi: "1,5 saat sürdü, olmadı"). Neden bilinmiyor. Önlemler → `lib/anim.js`: kare partisine 2 dk sınır (takılırsa Gemini düzeltir), sampleCheck 90 sn sınır + kare süresi ölçümü (sonda başın 4 katı ve 250 ms üstü ya da 700 ms üstü → Gemini'ye hız düzeltmesi), prompta kural 10 (renderAt sabit sürede)
- Mac test 3 dk 18 sn yatay (Shackleton): TTS 1,5 dk, Google 2 kez yoğun (otomatik kurtardı), Gemini ~6,5 dk, render 100 sn, toplam ~12 dk, video iyi → `AVK-Studio Test/Animasyon 3dk/`, betik `test/anim-3dk.js`. Kalite kontrolü adımı testte çalışmadı (test betiğinde ana pencere yok, Electron pencere kapanınca çıktı; gerçek programda sorun değil)
- v0.2.1 YAYINDA (1 Ara 2026, commit 1b62c40, 3 platform derlemesi başarılı)
- Sıradaki: Hakan Kurt ve animasyon üyesine güncelleyip tekrar denemelerini, hata olursa "Hata bildir" ZIP dosyasını topluluktan göndermelerini söyle; hata sürerse üyeden yeni hata metnini iste (artık nedeni gösterir)

## Sıradaki adımlar
- [x] Animasyon: kullanıcı denedi, v0.2.0 yayınlandı (30 Kas, 3 platform)
- [ ] Animasyon: üyelere duyur (Google hesabı + AI Studio ücretsiz, Flow kredisi harcamaz, 10-25 dk sürer)
- [ ] Çöp Adam: kapak görseli / başlık-hashtag önerisi (PDF Bölüm 9) isteğe bağlı eklenebilir
- [ ] v0.1.9 yayınlandı (25 Kas), Windows üyesinden tekrar denemesini ve hata olursa "Hata raporunu kopyala" metnini iste
- [ ] Aynı hatayı alan üyeden "Hata raporunu kopyala" çıktısı iste (Teşhis satırı nedeni gösterir)
- [ ] İsteğe bağlı (v0.1.6): açık kalan programda periyodik güncelleme kontrolü (şu an yalnızca açılışta kontrol ediyor, `main.js` checkUpdate)
- [ ] Şifre değiştirmeyi gerçek hesapla dene
- [ ] Üyelere duyur: şifre değiştirme, Flow "Vazgeç", hata raporu düğmesi, Zaman Yolculuğu'nda konuşma yazmak
- [ ] Skool duyurusuna/kılavuza Mac "damaged" çözümünü de ekle (Mac kullanıcıları için)
- [ ] Kredi gerektiren gerçek test (onay al): UGC 1 klip (video yakalama), Ürün Tanıtımı 2 sahne (referans yeniden kullanımı + indirme), Zaman Yolculuğu 30 sn
- [ ] Admin panelinden Skool CSV'sini yükle (yüklenmeden üyeler kayıt olamaz)
- [ ] Kılavuzu ve indirme linkini Skool'da paylaş
- [ ] Kredi harcamayan eksik testler: Claude seçeneği, referans fotoğrafla karakter kiti, bildirim sesi
- [ ] Kredi gerektiren testler (onay al): yatay video üretimi, Sinematik uçtan uca (15 sn video + devam storyboard'u), Ürün Tanıtımı, Zaman Yolculuğu
- [ ] Windows'ta gerçek kurulum testi (elimizde Windows yok; ilk Windows üyesinden geri bildirim)
- [ ] Sıfır bir Mac'te (Chrome yok) gömülü Chromium ile Flow girişi testi
- [ ] İsteğe bağlı: Mac imzalama (Apple Developer, 99$/yıl) ve Windows imzası; uyarı kalkar, Mac otomatik güncelleme çalışır; "damaged" hatasını da kökten çözer

## Önemli kararlar / kısıtlar
- Flow ızgarasında video `<video>` değil `flow-video-tile` küçük resmidir. İndirme: karoya tıkla > "Medyayı indir" > 720p (ücretsiz). 1080p/4K yükseltilmiş seçenekler kredi harcar, dokunulmaz.
- Zaman Yolculuğu: tek klip en fazla 15 sn; toplam süre planClips ile bölünür, son klip en az 4 sn. Yumuşak geçiş klip başına ~0,4 sn kısaltır.
- ChatGPT ücretsiz sürümü tek görsel kabul eder: ilk görsel gönderilir, uyarı notu gösterilir.
- Flow düğmeleri sabit etiketlerle bulunur (TR/EN). Flow arayüzü değişirse `lib/flow.js` içindeki SEL tablosu güncellenir, yeni sürüm yayınlanır.
- Video modeli sabitlenmez (Flow'un varsayılanı kullanılır). Süre: normal 8 sn, Sinematik 15 sn (≈60 kredi).
- Her ücretli üretimden önce kredi tahmini + kullanıcı onayı şart.
- Metinlerde şapkalı â yok, üyelere "siz" hitabı.
- Test sırasında aynı anda birden fazla Chrome/süreç açma: profil kilitlenir (`pkill -f "AVK Studio/browser-profile"` ile temizle).
- Yeni sürüm yayını: `package.json` sürümünü artır, `git tag vX.Y.Z && git push origin vX.Y.Z` (akış kendisi derler ve yayınlar).
- Kullanıcı verileri `~/Library/Application Support/AVK Studio` (ad değişse de aynı kalır).

## 2 Ara: Flow ajan modu (v0.2.2)
- Windows üyesi (v0.2.1, rapor 01.12 20:56): "Flow ayar düğmesi bulunamadı". Sebep: Flow ajanı yan panelde açık; ayar düğmesi yok
- Düzeltme → `lib/flow.js` leaveAgent (paneli ve ajan anahtarını kapatır). Test: `test/diag-agent.js <klasör>` (kredisiz; `AVK_SUB=1` ajan ayarları sayfası). Mac'te 3 durum da geçti
- [ ] Raporu gönderen üyeye güncellemesini söyle
- v0.2.2 yayında (2 Ara). Dikkat: GitHub Actions 3 ayrı sürüm kaydı oluşturdu, dosyalar elle tek sürümde toplandı. Her yayından sonra `gh release view` ile 8 dosyayı kontrol et. Fazlalık 2 taslak 3 Ara'da silindi

## 2-3 Ara: v0.2.2 sonrası üye takibi
- Serdar Öztürk (rapor `AVK-Studio Hatalar/AVK-Hata-Raporu-2026-12-02-2248`, v0.2.1, Windows) ve Hakan Kurt (`AVK-Studio Hatalar/Ekran görüntüsü 2026-12-02 225118.png`): "Flow ayar düğmesi bulunamadı" (ajan paneli). İki hata da v0.2.2 yayınından (2 Ara 22:52) önce
- v0.2.2 düzeltmesi üyelerin Windows bilgisayarında henüz doğrulanmadı
- [ ] İkisi de v0.2.2'yi indirip tekrar denesin (Windows: https://github.com/tnrklcan/avk-studio/releases/latest/download/AVK-Sinema-Windows.exe)
- [ ] Hata sürerse "Hata bildir" raporunu iste; ilk satırdaki sürümü kontrol et
- [x] GitHub'daki 2 fazlalık v0.2.2 taslağı silindi (3 Ara)
