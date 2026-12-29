# Outlier Badge

[English](README.md)

YouTube'da her video kartının köşesine outlier skorunu basan Firefox eklentisi.
Skor = videonun izlenmesi / kanalın diğer son N uygun videosunun izlenme **medyanı**. Medyan
bilerek seçildi: tek bir viral video ortalamayı yukarı çekip aynı kanalın diğer
videolarını "outlier değil" gösterirdi. Shorts kendi havuzunda, normal videolar
kendi havuzunda puanlanır, canlı yayınlar hiçbir havuza girmez. Video sayfasında
ayrıca skorun ayrıntısı ve kanalın son videolarının izlenme dağılımı görünür.
Rozete tıklamak küçük bir menü açar: kapak ve başlığı panoya kopyala, kapağı
indir ya da videoyu eklentinin kendi kütüphanesine kaydet; kütüphanede kayıtlar
projelere ayrılır, JSON olarak dışa ve içe aktarılır, skorlar sayfa açılınca
tazelenir. İzlediğin video, video sayfasındaki panelden ya da eklentinin
ikonundan da kaydedilebilir.

Sunucu, API anahtarı, hesap yok: eklenti youtube.com içinden YouTube'un kendi
dahili (InnerTube) uçlarına oturumsuz istek atar. Kanal verileri varsayılan
olarak 24 saat `storage.local` içinde tutulur. Büyük örneklemler için birden
fazla sayfa gerekebilir. Kartlar ekrana yaklaştıkça işlenir.

![YouTube ana sayfasında outlier skorları](screenshots/home.webp)

![İzleme sayfasındaki panel](screenshots/watch-panel.webp)

![Rozet menüsü](screenshots/badge-menu.webp)

![Kütüphane sayfası](screenshots/library.webp)

## Kurulum

[addons.mozilla.org'dan yükleyin](https://addons.mozilla.org/tr/firefox/addon/youtube-outlier-badge/).
Bunun yerine buradaki kodu çalıştırmak için: `about:debugging#/runtime/this-firefox`
→ **Geçici Eklenti Yükle** → bu dizindeki `manifest.json`, Firefox kapanınca
kaybolur.

## Kullanım

Araç çubuğundaki simgeden rozetleri ve Shorts puanlamasını kapatabilir, düşük
skorları gizleyebilir, önbellek ömrünü ve dili ayarlayabilir veya önbelleği
temizleyebilirsiniz. Aynı pencerede o sekmede kaç kartın taranıp
kaçının skorlandığı yazar, rozet çıkmıyorsa nedeni oradan görünür. Arayüz Türkçe
ve İngilizce, varsayılan olarak tarayıcının diline uyar.

### Kanal verilerinin saklanma süresi

**Önbellek ömrü** varsayılan olarak 24 saattir. Daha uzun süreler için
1, 3 veya 6 ay (30, 90 veya 180 gün), 1 yıl (365 gün) ya da **Sınırsız**
seçilebilir. Ayarlarda kayıtlı kanal sayısı ve önbellek boyutu görünür.
≈ işareti boyutun tahmini olduğunu belirtir.

**Sınırsız** seçildiğinde kanal verileri ve kayıtlı kütüphane skorları
zamanla geçerliliğini yitirmez. Önbellekte 400 kanal sınırı devam eder.
Sınırı değiştirince kayıtlı sayfalar kullanılır ve gerekirse yenileri alınır.
Eski izlenme sayıları ve eksik yeni videolar skorları etkileyebilir.
Güncel veriler için **Önbelleği temizle**'yi seçip YouTube'u yenileyin.
Kayıtlı videolar, ayarlar ve izleme ilerlemesi korunur. Kayıtlı skorları
kütüphaneden elle yenileyebilirsiniz.

### Karşılaştırma sınırı

Araç çubuğundaki **Karşılaştırma sınırı** bölümünde 15, 30, 60, 90, 120 veya
180'i seçin. İsterseniz 4 ile 180 arasında bir tam sayı girip **Uygula**'ya
basın. Varsayılan değer 30'dur. Değişiklik açık YouTube sekmelerine de yansır.

Sınır, rozet medyanına katılan **diğer uygun videoları** sayar. 30 seçilirse
kanalın Videolar veya Shorts sekmesindeki en yeni 30 uygun video kullanılır.
İzlediğiniz video, üyelere özel videolar, canlı yayınlar, tekrarlar ve
izlenmesi sıfır veya bilinmeyen videolar sayılmaz. Örneğin ilk 30 yüklemede
izlediğiniz video ve altı erişilemeyen video varsa yedi karşılaştırma daha
bulmak için eski sayfalara geçilir.

Rozet ipucunda ve izleme panelinde kullanılan gerçek sayı görünür. Kanalda
yeterli video yoksa veya istek başarısız olursa bu sayı daha düşük olabilir.
Her tarama en fazla 24 sayfa okur. Art arda sekiz sayfada uygun video
bulunamazsa durur. Skor için en az üç karşılaştırma gerekir.

### Tek videoya özel karşılaştırma

İzleme sayfasında skorun yanındaki **Geçmişi incele**'ye tıklayın. Grafik
varsayılan olarak kapalıdır. Her videoda açılması için araç çubuğundan
**Grafiği varsayılan olarak aç** seçeneğini etkinleştirin. Grafik kapalıyken
de skor normal örneklemle hesaplanır. **Grafiği gizle** çubukları kaldırır ve
videodan ayrılana kadar seçiminizi korur.

**Rozet örneklemi** normal skor için kullanılan videoları gösterir.
İzlediğiniz video da turuncu çubukla gösterilebilir. **Yüklenenler**
alınan sayfalardaki tüm uygun videoları kullanır. **Daha eski videoları
yükle** her tıklamada yaklaşık 60 uygun video daha arar. Son 30, 90 veya
365 günü seçebilir ya da **Tarih seç** ile iki uç da dahil bir aralık
belirleyebilirsiniz.

İzleme sayfasındaki skor, medyan ve sıralama seçiminize göre güncellenir.
**Rozet örneklemi** veya **Grafiği gizle** normal skoru geri getirir.
Akıştaki rozetler ve kaydedilen skorlar ayarlardaki sınırı kullanır.

Grafik, rozet için alınan sayfaları kullanır. Her işlem en fazla sekiz ek sayfa tarar.
Aralık tamamlanmadıysa **Aramaya devam et**'i kullanın. Videoların yeniden
eskiye sıralandığı varsayılır. Sınırdaki yayın tarihleri video ayrıntılarından
doğrulanamazsa önceki grafik korunur. Çubuklar seçilen tarihlerde yayımlanan
videoların bugünkü toplam izlenmesini gösterir.

### İzlemediğiniz videoları bulma

**Geçmişi incele** bölümünde **İzlenenleri soluk göster** seçeneğini açın ve
kaydırıcıyla %1 ile %100 arasında bir eşik belirleyin. Varsayılan eşik
%90'dır. Eşiğe ulaşan çubuklar soluklaşır ve tıklanabilir kalır. İlerleme
bilgisini görmek için çubuğun üzerine gelin veya klavyeyle odaklanın.
Çubuk yükseklikleri, skorlar ve karşılaştırma grubu değişmez.

Grafik, kaç videonun ilerlemesinin bilindiğini gösterir. Eklenti YouTube'un
küçük resimlerdeki kırmızı çubuklarını ve oynatıcıda izlenen bölümleri
kullanır. İzleme geçmişinizin tamamına erişemez. **Kanalın yüklemelerini aç**
bağlantısıyla eski videolara göz attığınızda grafikteki bilgiler güncellenir.
İlerlemesi bilinmeyen videolar soluklaştırılmaz.

Seçenek varsayılan olarak kapalıdır. Açıkken video kimlikleri ve görülen en
yüksek yüzdeler tarayıcı profilinde yerel olarak saklanır. Aynı profildeki
YouTube hesapları bu verileri paylaşır. Gizli pencerelerde çalışmaz ve ek
istek göndermez. Seçeneği kapatmak kaydı durdurur. Kayıtları silmek için
**İzleme bilgileri** altında **Kapat ve kayıtlı ilerlemeyi sil**'i seçin.

### Grafikteki video başlıklarının dili

Araç çubuğundaki **Grafik başlıkları** ayarı varsayılan olarak **YouTube dili**
seçeneğini kullanır. Sayfanın dili belirtilmemişse tarayıcının dili kullanılır.
İsterseniz Almanca gibi bir dili kendiniz seçebilirsiniz. **Arayüz dili**
eklentinin menülerini ayrı olarak ayarlar.

Grafik önce İngilizce skor verilerindeki başlıkları gösterir. Grafik açıkken
gerektiğinde YouTube'dan seçilen dilde kanal sayfaları alınır ve başlıklar
video kimliklerine göre eşleştirilir. Eşleşme yoksa önceki başlık korunur.
Sonuçlar geçerli sekmede önbelleğe alınır. İngilizce seçilirse ek istek
gönderilmez. Başlık dili izlenmeleri, yayın tarihlerini ve skorları etkilemez.

Çevrimdışı testler için `node test/history.js` ve `node test/progress.js`, ayrıştırma,
skor ve canlı YouTube testleri için `node test/check.js` komutunu çalıştırın.

## Bilinen sınırlar

- Kanal izlenmeleri YouTube tarafından yuvarlanmış gelir ("1.2M views"), skor
  yaklaşık bir orandır, kesin değildir.
- 7 günden yeni videolar henüz izlenme toplamamıştır, skorları olduğundan düşük
  çıkar. Rozetin yanındaki nokta bunu işaretler.
- Karşılaştırmada en yeni uygun videolar kullanılır. Büyüyen bir kanalda eski
  bir video hak ettiğinden yüksek skor alır.
- Üyelere özel videoların izlenmesi dışarıya hiç verilmiyor: ne baseline'a
  girerler ne de puanlanabilirler.
- Havuzda 3'ten az video kalırsa skor hesaplanmaz, rozet çıkmaz.
- InnerTube resmi olmayan bir arayüz. YouTube alan adlarını değiştirirse rozet
  kaybolur, sayfa bozulmaz.

## Lisans

GPL-3.0-only. Bkz. [LICENSE](LICENSE).
