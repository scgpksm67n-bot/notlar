// Diller, seviyeler ve konuşma konuları. Konular dilden bağımsızdır: her dilde aynısı oynanır.

const LANGS = [
  { id: 'en', tr: 'İngilizce', en: 'English', loc: 'en-US', hi: 'Hello' },
  { id: 'de', tr: 'Almanca', en: 'German', loc: 'de-DE', hi: 'Hallo' },
  { id: 'es', tr: 'İspanyolca', en: 'Spanish', loc: 'es-ES', hi: 'Hola' },
  { id: 'fr', tr: 'Fransızca', en: 'French', loc: 'fr-FR', hi: 'Bonjour' },
  { id: 'it', tr: 'İtalyanca', en: 'Italian', loc: 'it-IT', hi: 'Ciao' },
];
const langOf = id => LANGS.find(l => l.id === id) || LANGS[0];

const LEVELS = [
  { id: 'A1', tr: 'Sıfırdan başlıyorum', how: 'absolute beginner: only the most common 300 words, present tense, sentences of at most 6 words, one sentence plus one very simple question' },
  { id: 'A2', tr: 'Basit cümleler kurarım', how: 'elementary: common everyday words, short simple sentences, simple past and future are fine' },
  { id: 'B1', tr: 'Derdimi anlatırım', how: 'intermediate: natural everyday language, moderate sentence length, explain rare words by context' },
  { id: 'B2', tr: 'Rahat konuşurum', how: 'upper intermediate: natural speed and idioms, ask for opinions and reasons' },
  { id: 'C1', tr: 'Akıcıyım, inceltmek istiyorum', how: 'advanced: rich, nuanced language, challenge the learner politely, point out unnatural phrasing' },
];
const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[1];

const AIMS = [
  { id: 'gunluk', tr: 'Günlük konuşma' },
  { id: 'seyahat', tr: 'Seyahat' },
  { id: 'is', tr: 'İş hayatı' },
  { id: 'sinav', tr: 'Sınav' },
];

// lv: en uygun başlangıç seviyesi
const TOPICS = [
  { id: 'tanisma', cat: 'gunluk', lv: 'A1', scene: 'home', t: 'Tanışma', d: 'İlk kez konuştuğun biriyle tanış.', role: 'You have just met the learner at a friend\'s house.', g: ['Adını ve nereli olduğunu söyle', 'Ne iş yaptığını anlat', 'Karşındakine bir soru sor'] },
  { id: 'ailem', cat: 'gunluk', lv: 'A1', scene: 'home', t: 'Ailem ve evim', d: 'Aileni ve yaşadığın yeri anlat.', role: 'You are a new neighbour, curious about the learner\'s family and home.', g: ['Ailenden iki kişiyi anlat', 'Evini tarif et', 'Komşuna evini sor'] },
  { id: 'kafe', cat: 'gunluk', lv: 'A1', scene: 'cafe', t: 'Kafede sipariş', d: 'İçecek ve tatlı iste, hesabı öde.', role: 'You are the person at the counter of a small café. The oat milk has just run out.', g: ['Bir içecek iste', 'Yanına yiyecek bir şey sor', 'Hesabı iste'] },
  { id: 'gunum', cat: 'gunluk', lv: 'A2', scene: 'city', t: 'Günüm nasıl geçti', d: 'Dün ne yaptığını geçmiş zamanla anlat.', role: 'You are an old friend catching up by phone.', g: ['Dün yaptığın üç şeyi anlat', 'Hoşuna giden bir anı söyle', 'Yarınki planını söyle'] },
  { id: 'market', cat: 'gunluk', lv: 'A2', scene: 'shop', t: 'Pazarda alışveriş', d: 'Fiyat sor, miktar söyle, pazarlık et.', role: 'You are a cheerful market seller. Your first price for the strawberries is a bit high.', g: ['Bir ürünün fiyatını sor', 'Ne kadar istediğini söyle', 'İndirim iste'] },
  { id: 'doktor', cat: 'gunluk', lv: 'A2', scene: 'clinic', t: 'Doktorda', d: 'Şikâyetini anlat, ne yapacağını öğren.', role: 'You are a family doctor in a role-play. Ask about symptoms and give only ordinary general advice, as an actor in a language lesson.', g: ['Neren ağrıyor, anlat', 'Ne zamandır sürdüğünü söyle', 'İlacı nasıl alacağını sor'] },
  { id: 'davet', cat: 'gunluk', lv: 'B1', scene: 'cafe', t: 'Davet ve nazikçe reddetme', d: 'Bir daveti kırmadan geri çevir.', role: 'You are a friend inviting the learner to a party on Saturday. You insist a little at first.', g: ['Davet için teşekkür et', 'Gelemeyeceğini nedeniyle söyle', 'Başka bir gün öner'] },
  { id: 'film', cat: 'gunluk', lv: 'B1', scene: 'home', t: 'Film ve dizi sohbeti', d: 'Sevdiğin bir filmi anlat, savun.', role: 'You are a friend who loves films and has a different taste from the learner.', g: ['Bir filmin konusunu anlat', 'Neden sevdiğini söyle', 'Karşı görüşe cevap ver'] },

  { id: 'havaalani', cat: 'seyahat', lv: 'A2', scene: 'plane', t: 'Havaalanında', d: 'Bagaj ver, koltuk seç, kapıyı sor.', role: 'You work at an airline check-in desk. The learner\'s bag is two kilos too heavy.', g: ['Nereye uçtuğunu söyle', 'Cam ya da koridor koltuğu iste', 'Bagaj sorununu çöz'] },
  { id: 'pasaport', cat: 'seyahat', lv: 'A2', scene: 'plane', t: 'Pasaport kontrolü', d: 'Görevlinin sorularını cevapla.', role: 'You are a polite but serious border officer.', g: ['Geliş nedenini söyle', 'Ne kadar kalacağını söyle', 'Nerede kalacağını söyle'] },
  { id: 'otel', cat: 'seyahat', lv: 'A2', scene: 'city', t: 'Otele giriş', d: 'Odanı al, sorun varsa söyle.', role: 'You are a hotel receptionist. The booked room is not ready yet.', g: ['Rezervasyonunu söyle', 'Bekleme sorununu konuş', 'Kahvaltı saatini sor'] },
  { id: 'yol', cat: 'seyahat', lv: 'A1', scene: 'city', t: 'Yol sorma', d: 'Kayboldun, yoldan geçene sor.', role: 'You are a local passer-by in the city centre.', g: ['Kibarca durdur ve sor', 'Ne kadar uzak olduğunu öğren', 'Tarifi kendi sözünle tekrarla'] },
  { id: 'restoran', cat: 'seyahat', lv: 'B1', scene: 'cafe', t: 'Restoranda sorun', d: 'Yanlış yemek geldi, kibarca çöz.', role: 'You are a waiter who has brought the wrong dish.', g: ['Sorunu kibarca anlat', 'Ne istediğini söyle', 'Hesapta düzeltme iste'] },
  { id: 'kayip', cat: 'seyahat', lv: 'B1', scene: 'plane', t: 'Kayıp bavul', d: 'Bavulunu tarif et, adres bırak.', role: 'You work at the lost luggage office. Never ask for a real address or phone number; a hotel name is enough.', g: ['Ne olduğunu anlat', 'Bavulunu tarif et', 'Ne zaman haber verileceğini öğren'] },

  { id: 'kendinitanit', cat: 'is', lv: 'B1', scene: 'office', t: 'İş görüşmesi', d: 'Kendini tanıt, neden sen, anlat.', role: 'You are interviewing the learner for a job they choose. Ask the job first, then typical interview questions.', g: ['Kendini kısaca tanıt', 'Güçlü bir yanını örnekle anlat', 'Görüşmeciye bir soru sor'] },
  { id: 'toplanti', cat: 'is', lv: 'B1', scene: 'office', t: 'Toplantıda söz almak', d: 'Fikrini söyle, katılmadığını belirt.', role: 'You are leading a team meeting about moving a launch date. You want to delay it by a month.', g: ['Fikrini söyle', 'Bir noktaya kibarca karşı çık', 'Sonraki adımı öner'] },
  { id: 'telefon', cat: 'is', lv: 'B1', scene: 'office', t: 'Müşteriyle telefon', d: 'Geciken siparişi açıkla.', role: 'You are a customer whose order is a week late. You are annoyed but fair.', g: ['Özür dile ve durumu açıkla', 'Yeni bir tarih ver', 'Bir çözüm öner'] },
  { id: 'kucuksohbet', cat: 'is', lv: 'A2', scene: 'office', t: 'Ofiste ayaküstü sohbet', d: 'Kahve başında iki laf et.', role: 'You are a colleague at the coffee machine on Monday morning.', g: ['Hafta sonunu anlat', 'Karşındakine hafta sonunu sor', 'Sohbeti kibarca bitir'] },
  { id: 'maas', cat: 'is', lv: 'B2', scene: 'office', t: 'Maaş görüşmesi', d: 'Zam iste, gerekçeni savun.', role: 'You are the learner\'s manager. The budget is tight, but you are open to good arguments.', g: ['Ne istediğini açıkça söyle', 'İki gerekçe göster', 'Karşı teklife cevap ver'] },

  { id: 'resim', cat: 'sinav', lv: 'A2', scene: 'park', t: 'Bir yeri tarif etme', d: 'Sınavdaki gibi bir dakika konuş.', role: 'You are a speaking examiner. Ask the learner to describe a place they know well, then ask follow-up questions.', g: ['Yerin nerede olduğunu söyle', 'Nasıl göründüğünü anlat', 'Neden önemli olduğunu söyle'] },
  { id: 'gorus', cat: 'sinav', lv: 'B1', scene: 'park', t: 'Görüş bildirme', d: 'Bir görüşü iki nedenle savun.', role: 'You are a speaking examiner. Ask whether phones should be allowed in schools, then probe the answer.', g: ['Görüşünü net söyle', 'İki neden ver', 'Karşı görüşü de an'] },
  { id: 'karsilastir', cat: 'sinav', lv: 'B2', scene: 'city', t: 'Karşılaştırma', d: 'Şehir mi köy mü, tart ve seç.', role: 'You are a speaking examiner. Ask the learner to compare living in a big city and in a village.', g: ['İki benzerlik ya da fark söyle', 'Örnek ver', 'Sonuca bağla'] },
  { id: 'varsayim', cat: 'sinav', lv: 'B2', scene: 'park', t: 'Eğer olsaydı', d: 'Koşul cümleleriyle hayal kur.', role: 'You are a speaking examiner asking hypothetical questions that need conditional sentences.', g: ['Bir koşul cümlesi kur', 'Geçmişle ilgili bir keşke söyle', 'Nedenini açıkla'] },
  { id: 'tartisma', cat: 'sinav', lv: 'C1', scene: 'city', t: 'Tartışma', d: 'Zor bir konuda ince ayrımlar yap.', role: 'You are a speaking examiner debating whether remote work weakens cities. Take the opposite side to the learner.', g: ['Savını kur', 'Karşı savı çürüt', 'Görüşünü bir şartla sınırla'] },
];
const FREE = { id: 'serbest', cat: 'gunluk', lv: 'A1', scene: null, t: 'Serbest sohbet', d: 'Konu yok, canın ne isterse.', role: 'A relaxed free chat. Start from something you remember about the learner if you know anything, otherwise ask how their day is going.', g: [] };

const ERR = {
  key: 'Anahtar yok ya da Anthropic kabul etmedi.',
  credit: 'Claude Console bakiyen bitmiş. Bakiye yükleyip yeniden dene.',
  offline: 'İnternete ulaşılamadı. Yeniden dene.',
  not_granted: 'Öğretmenin konuşabilmesi için Claude iznine gerek var. Sayfayı yenileyip izin ver.',
  sampling_disabled: 'Bu hesapta Claude kullanımı kapalı.',
  rate_limited: 'Çok sık istek gitti. Biraz bekleyip yeniden dene.',
  session_expired: 'Oturumun kapanmış. Claude’a yeniden giriş yap.',
  refused: 'Öğretmen bu cümleye cevap vermedi. Başka türlü söylemeyi dene.',
  none: 'Öğretmene buradan ulaşılamıyor. Sayfayı Claude hesabınla aç.',
  other: 'Bağlantı koptu. Yeniden dene.',
};
