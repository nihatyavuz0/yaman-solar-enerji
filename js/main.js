/* ==========================================================================
   Yaman Solar Enerji — Interactive Frontend Logic
   Slider, sticky header, calculator, project filter, FAQ, modals & form
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Sticky / Scroll-aware Header (Linked seamlessly to Hero Slider)
     ------------------------------------------------------------------------ */
  const header = document.getElementById('siteHeader');
  const whatsappFab = document.getElementById('whatsappFab');
  const isSolidSubpage = header && header.classList.contains('header-solid');

  function updateHeaderScroll() {
    const y = window.scrollY;
    if (whatsappFab) {
      whatsappFab.classList.toggle('visible', y > 480);
    }
    if (!header || isSolidSubpage) return;
    if (y > 40) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  }

  window.addEventListener('scroll', updateHeaderScroll, { passive: true });
  updateHeaderScroll();

  /* ------------------------------------------------------------------------
     2. Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const mobileCloseBtn = document.getElementById('mobileCloseBtn');
  const mobileBackdrop = document.getElementById('mobileBackdrop');

  function setDrawerOpen(open) {
    if (!mobileDrawer) return;
    mobileDrawer.classList.toggle('open', open);
    mobileDrawer.setAttribute('aria-hidden', String(!open));
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  if (mobileMenuBtn) mobileMenuBtn.addEventListener('click', () => setDrawerOpen(true));
  if (mobileCloseBtn) mobileCloseBtn.addEventListener('click', () => setDrawerOpen(false));
  if (mobileBackdrop) mobileBackdrop.addEventListener('click', () => setDrawerOpen(false));
  if (mobileDrawer) {
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawerOpen(false));
    });
  }

  /* ------------------------------------------------------------------------
     3. 3-Slide Hero Slider (Auto-play, Tabs, Arrows, Touch Swipe, Keyboard)
     ------------------------------------------------------------------------ */
  const heroSlider = document.querySelector('.hero-slider');
  if (heroSlider) {
    const slides = Array.from(heroSlider.querySelectorAll('.slide'));
    const tabs = Array.from(heroSlider.querySelectorAll('.slider-tab'));
    const prevBtn = document.getElementById('sliderPrev');
    const nextBtn = document.getElementById('sliderNext');
    const DURATION = 6500;
    let currentIndex = 0;
    let timerId = null;

    function goToSlide(index) {
      currentIndex = (index + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('active', i === currentIndex));
      tabs.forEach((t, i) => {
        const isActive = i === currentIndex;
        t.classList.toggle('active', isActive);
        t.setAttribute('aria-selected', String(isActive));
        // Restart CSS progress animation cleanly
        const bar = t.querySelector('.slider-tab-progress');
        if (bar) {
          bar.style.animation = 'none';
          void bar.offsetWidth;
          bar.style.animation = '';
        }
      });
      restartTimer();
    }

    function restartTimer() {
      clearInterval(timerId);
      timerId = setInterval(() => goToSlide(currentIndex + 1), DURATION);
    }

    if (prevBtn) prevBtn.addEventListener('click', () => goToSlide(currentIndex - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => goToSlide(currentIndex + 1));

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const idx = parseInt(tab.dataset.target, 10);
        if (!Number.isNaN(idx)) goToSlide(idx);
      });
    });

    heroSlider.addEventListener('mouseenter', () => {
      heroSlider.classList.add('paused');
      clearInterval(timerId);
    });

    heroSlider.addEventListener('mouseleave', () => {
      heroSlider.classList.remove('paused');
      restartTimer();
    });

    // Touch swipe support
    let touchStartX = 0;
    heroSlider.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].clientX;
    }, { passive: true });

    heroSlider.addEventListener('touchend', (e) => {
      const diff = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(diff) > 45) {
        goToSlide(diff < 0 ? currentIndex + 1 : currentIndex - 1);
      }
    }, { passive: true });

    restartTimer();
  }

  /* ------------------------------------------------------------------------
     4. Interactive Solar Savings & System Calculator
     ------------------------------------------------------------------------ */
  const billRange = document.getElementById('billRange');
  const billDisplay = document.getElementById('billDisplay');
  const billLabelText = document.getElementById('billLabelText');
  const regionSelect = document.getElementById('regionSelect');
  const calcTypeBtns = document.querySelectorAll('.calc-type-btn');
  const calcSystemTitle = document.getElementById('calcSystemTitle');
  const resPower = document.getElementById('resPower');
  const resPanels = document.getElementById('resPanels');
  const resProd = document.getElementById('resProd');
  const resSavings = document.getElementById('resSavings');
  const calcPaybackNote = document.getElementById('calcPaybackNote');
  const calcToFormBtn = document.getElementById('calcToFormBtn');

  let activeCalcType = 'villa';
  let activeCalcMult = 1;
  let lastCalcSummary = '';

  const typeMeta = {
    villa: {
      title: 'Villa / Konut İçin Önerilen Sistem',
      label: 'Aylık Ortalama Elektrik Faturanız',
      serviceValue: 'Villa Çatı GES',
      unitPrice: 4.35,
      paybackBase: 4.2,
    },
    bagevi: {
      title: 'Bağ Evi (Off-Grid) Önerilen Paket',
      label: 'Aylık Hedeflenen Enerji Karşılığı',
      serviceValue: 'Bağ Evi (Off-Grid)',
      unitPrice: 4.35,
      paybackBase: 4.6,
    },
    tarimsal: {
      title: 'Tarımsal Sulama İçin Solar Sistem',
      label: 'Aylık Ortalama Mazot / Enerji Gideri',
      serviceValue: 'Tarımsal Sulama Sistemi',
      unitPrice: 5.1,
      paybackBase: 2.3,
    },
  };

  function formatTR(num) {
    return Math.round(num).toLocaleString('tr-TR');
  }

  function updateCalculator() {
    if (!billRange || !regionSelect) return;
    const monthlyBill = parseFloat(billRange.value);
    const annualYieldPerKw = parseFloat(regionSelect.value);
    const meta = typeMeta[activeCalcType];

    billDisplay.textContent = `${formatTR(monthlyBill)} ₺`;
    billLabelText.textContent = meta.label;
    calcSystemTitle.textContent = meta.title;

    const annualKwhNeed = ((monthlyBill / meta.unitPrice) * 12) * activeCalcMult;
    const rawKw = Math.max(3.3, annualKwhNeed / annualYieldPerKw);
    const panelCount = Math.max(6, Math.ceil((rawKw * 1000) / 550));
    const exactKw = (panelCount * 0.55);
    const annualProduction = exactKw * annualYieldPerKw;
    const annualSavings = monthlyBill * 12 * 0.92;
    const payback = Math.max(1.8, (meta.paybackBase * (1450 / annualYieldPerKw))).toFixed(1);

    resPower.textContent = `${exactKw.toFixed(1)} kWp`;
    resPanels.textContent = `${panelCount} Adet`;
    resProd.textContent = `${formatTR(annualProduction)} kWh`;
    resSavings.textContent = `${formatTR(annualSavings)} ₺`;
    calcPaybackNote.innerHTML = `Tahmini kendini amorti etme süresi: <strong>~${payback} yıl</strong>. Kesin fiyat ve mühendislik raporu ücretsiz keşif sonrası belirlenir.`;

    lastCalcSummary = `Hesaplayıcı Özeti — ${meta.title}: ${exactKw.toFixed(1)} kWp (${panelCount} adet 550W panel), aylık gider: ${formatTR(monthlyBill)} TL, tahmini yıllık üretim: ${formatTR(annualProduction)} kWh.`;
  }

  if (billRange) {
    billRange.addEventListener('input', updateCalculator);
    regionSelect.addEventListener('change', updateCalculator);
    calcTypeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        calcTypeBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeCalcType = btn.dataset.type;
        activeCalcMult = parseFloat(btn.dataset.mult) || 1;
        updateCalculator();
      });
    });
    updateCalculator();
  }

  if (calcToFormBtn) {
    calcToFormBtn.addEventListener('click', () => {
      const fService = document.getElementById('fService');
      const fMessage = document.getElementById('fMessage');
      if (fService) fService.value = typeMeta[activeCalcType].serviceValue;
      if (fMessage) fMessage.value = lastCalcSummary;
      const contactSec = document.getElementById('iletisim');
      if (contactSec) contactSec.scrollIntoView({ behavior: 'smooth' });
    });
  }

  /* ------------------------------------------------------------------------
     5. Project Gallery Filter
     ------------------------------------------------------------------------ */
  const filterBtns = document.querySelectorAll('.filter-btn');
  const projectCards = document.querySelectorAll('.project-card');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      projectCards.forEach((card) => {
        const show = filter === 'all' || card.dataset.category === filter;
        card.classList.toggle('hidden', !show);
      });
    });
  });

  /* ------------------------------------------------------------------------
     6. FAQ Accordion
     ------------------------------------------------------------------------ */
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach((item) => {
    const btn = item.querySelector('.faq-question');
    const answer = item.querySelector('.faq-answer');
    if (!btn || !answer) return;

    btn.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      faqItems.forEach((other) => {
        other.classList.remove('open');
        const otherBtn = other.querySelector('.faq-question');
        const otherAns = other.querySelector('.faq-answer');
        if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
        if (otherAns) otherAns.style.maxHeight = null;
      });

      if (!isOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        answer.style.maxHeight = `${answer.scrollHeight}px`;
      }
    });
  });

  /* ------------------------------------------------------------------------
     7. Service Pre-fill Buttons -> Contact Form
     ------------------------------------------------------------------------ */
  document.querySelectorAll('[data-prefill]').forEach((el) => {
    el.addEventListener('click', () => {
      const service = el.dataset.prefill;
      const fService = document.getElementById('fService');
      if (fService && service) {
        for (const opt of fService.options) {
          if (opt.value === service) {
            fService.value = service;
            break;
          }
        }
      }
    });
  });

  /* ------------------------------------------------------------------------
     8. Shared Modal (Blog Articles & Service Technical Details)
     ------------------------------------------------------------------------ */
  const modal = document.getElementById('contentModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalCloseBtn = document.getElementById('modalCloseBtn');

  const modalContentData = {
    // Service Details
    villa: {
      title: 'Villa Çatı GES — Teknik Kapsam',
      html: `
        <img src="assets/images/slide-1-villa.jpg" alt="Villa çatı GES" />
        <p>Villa ve müstakil konut projelerinde hem mimari estetiği hem de yıllık maksimum kWh verimini bir arada sunuyoruz. Kiremit, kenet, şıngıl veya düz teras çatılar için su yalıtımını bozmayan özel alüminyum montaj konstrüksiyonları kullanılır.</p>
        <h4>Öne Çıkan Sistem Özellikleri</h4>
        <ul>
          <li><strong>Sistem Tipi:</strong> On-Grid (Şebekeye Bağlı Mahsuplaşmalı) veya Hibrit (Lityum Bataryalı)</li>
          <li><strong>Kapasite Aralığı:</strong> 5 kWp – 25 kWp konut çözümleri</li>
          <li><strong>Donanım:</strong> Tier-1 N-Type / Monokristal paneller, yüksek verimli akıllı invertör</li>
          <li><strong>Garanti:</strong> 25 yıl lineer panel performans garantisi, 10 yıl ürün ve işçilik güvencesi</li>
        </ul>
      `,
    },
    bagevi: {
      title: 'Bağ Evi & Off-Grid Sistemler — Teknik Kapsam',
      html: `
        <img src="assets/images/service-bag-evi.jpg" alt="Bağ evi solar sistemi" />
        <p>Şebeke elektriğinin bulunmadığı bağ evleri, yayla evleri ve hobi bahçelerinde yılın 12 ayı kesintisiz elektrik sağlayan depolamalı sistemler tasarlıyoruz.</p>
        <h4>Hazır Paket Seçenekleri</h4>
        <ul>
          <li><strong>Hafta Sonu Paketi (3 kW):</strong> Aydınlatma, TV, buzdolabı, telefon/bilgisayar şarjı</li>
          <li><strong>Konfor Paketi (5 kW – 5 kWh LFP):</strong> Buzdolabı, hidrofor, TV, çamaşır makinesi, küçük ev aletleri</li>
          <li><strong>Tam Yaşam Paketi (8–10 kW – 10+ kWh LFP):</strong> Klima, bulaşık/çamaşır makinesi ve tüm ev yükleri</li>
        </ul>
      `,
    },
    karavan: {
      title: 'Karavan Solar Sistemleri — Teknik Kapsam',
      html: `
        <img src="assets/images/service-karavan.jpg" alt="Karavan güneş enerjisi" />
        <p>Karavan tavan ölçülerine ve günlük tüketiminize özel, sürüş güvenliğine uygun, aerodinamik ve yüksek verimli mobil solar paketler kuruyoruz.</p>
        <ul>
          <li><strong>Paneller:</strong> 400W – 1200W monokristal sert veya ultra hafif esnek panel seçenekleri</li>
          <li><strong>Batarya:</strong> 100Ah – 400Ah LiFePO4 (BMS korumalı) akü grupları</li>
          <li><strong>Şarj &amp; Dönüşüm:</strong> MPPT solar regülatör, DC-DC alternatör şarj cihazı ve tam sinüs invertör</li>
        </ul>
      `,
    },
    tekne: {
      title: 'Tekne & Marin Solar Sistemleri — Teknik Kapsam',
      html: `
        <img src="assets/images/service-tekne.jpg" alt="Tekne marin solar" />
        <p>Deniz ortamının yüksek nem, tuz ve rüzgâr koşullarına tam dayanıklı marin güneş enerjisi sistemleriyle koylarda sessiz ve yakıtsız konaklama konforu.</p>
        <ul>
          <li><strong>Koruma Sınıfı:</strong> IP68 bağlantı kutusu, kalaylı marin solar kablo, 316L krom aksam</li>
          <li><strong>Montaj:</strong> Radar kemeri, bimini üstü veya güverteye yürünebilir esnek panel uygulaması</li>
          <li><strong>Verimlilik:</strong> Gölgelemeye karşı bypass diyotlu yüksek verimli hücre yapısı</li>
        </ul>
      `,
    },
    tarimsal: {
      title: 'Tarımsal Sulama Solar Sistemleri — Teknik Kapsam',
      html: `
        <img src="assets/images/service-tarimsal.jpg" alt="Tarımsal sulama solar" />
        <p>Elektrik hattı çekme ve mazot giderini ortadan kaldıran, aküsüz yapısıyla uzun ömürlü solar dalgıç ve yüzey pompası sistemleri.</p>
        <ul>
          <li><strong>Pompa Desteği:</strong> 2 HP – 100 HP arası monofaze ve trifaze tüm pompalarla uyumlu</li>
          <li><strong>Sürücü Özellikleri:</strong> MPPT takibi, kuru çalışma koruması, otomatik seviye şamandırası</li>
          <li><strong>Opsiyon:</strong> İhtiyaç hâlinde şebeke veya jeneratör hibrit girişli çift kaynaklı çalışma</li>
        </ul>
      `,
    },
    aracsarj: {
      title: 'Araç Şarj İstasyonu & Solar Carport — Teknik Kapsam',
      html: `
        <img src="assets/images/slide-3-ev-carport.jpg" alt="Solar carport ve araç şarj" />
        <p>Güneş enerjisi santralinizle doğrudan haberleşen akıllı elektrikli araç şarj istasyonları ve estetik Solar Carport yapılarıyla aracınızı neredeyse sıfır maliyetle şarj edin.</p>
        <ul>
          <li><strong>Cihazlar:</strong> 7.4 kW / 11 kW / 22 kW AC Wallbox ve ticari DC hızlı şarj istasyonları</li>
          <li><strong>Solar Entegrasyon:</strong> Fazla güneş enerjisini otomatik algılayarak doğrudan araca aktarır</li>
          <li><strong>Güvenlik:</strong> Tip B kaçak akım koruması, RFID kart ve mobil uygulama erişimi</li>
        </ul>
      `,
    },

    // Blog Articles
    'villa-rehber': {
      title: 'Villa Çatı GES Rehberi: Maliyet, Amortisman ve Mahsuplaşma',
      html: `
        <img src="assets/images/slide-1-villa.jpg" alt="Villa çatı GES rehberi" />
        <p>Müstakil konutlarda artan elektrik tarifeleri ve elektrikli araç kullanımının yaygınlaşmasıyla birlikte çatı tipi güneş enerjisi sistemleri artık hem çevreci hem de yüksek getirili bir yatırım hâline geldi.</p>
        <h4>1. Doğru Güç Nasıl Hesaplanır?</h4>
        <p>Son 12 ayın elektrik faturalarındaki toplam kWh tüketimi incelenir. Örneğin yıllık 14.000 kWh tüketen bir villa için Ege veya Marmara bölgesinde yaklaşık 9 – 10 kWp kurulu güç, yıllık elektrik ihtiyacının tamamına yakınını karşılayabilir.</p>
        <h4>2. On-Grid mi, Hibrit Sistem mi?</h4>
        <p>Şebeke kesintilerinin nadir olduğu bölgelerde On-Grid sistemler aylık mahsuplaşma ile en hızlı geri dönüşü sunar. Kesinti yaşanan veya gece de tamamen kendi ürettiği enerjiyi kullanmak isteyen villalarda ise LiFePO4 bataryalı hibrit sistemler öne çıkar.</p>
        <h4>3. Amortisman Süresi</h4>
        <p>Kaliteli bileşenlerle kurulan bir villa GES sistemi ortalama 3,5 – 5 yılda kendini amorti eder ve 25 yılı aşan panel ömrü boyunca yüksek tasarruf üretmeye devam eder.</p>
      `,
    },
    'bagevi-rehber': {
      title: 'Bağ Evleri İçin Off-Grid Sistem Seçerken 5 Kritik Kriter',
      html: `
        <img src="assets/images/service-bag-evi.jpg" alt="Bağ evi off-grid sistem" />
        <p>Şebeke elektriğinin bulunmadığı bağ evlerinde doğru boyutlandırılmamış bir sistem, akşam saatlerinde enerjinin tükenmesine neden olabilir. İşte kurulum öncesi dikkat etmeniz gereken 5 temel nokta:</p>
        <ul>
          <li><strong>Günlük Tüketim Listesi:</strong> Buzdolabı, hidrofor, aydınlatma ve TV gibi cihazların günlük çalışma saatleri net çıkarılmalıdır.</li>
          <li><strong>İnvertör Demeraj Gücü:</strong> Hidrofor ve buzdolabı motorları ilk kalkışta anlık yüksek akım çeker; tam sinüs akıllı invertör seçilmelidir.</li>
          <li><strong>Lityum (LiFePO4) Batarya Tercihi:</strong> Uzun ömürlü ve derin deşarja dayanıklı bataryalar uzun vadede çok daha ekonomiktir.</li>
          <li><strong>Kış Ayları Hesabı:</strong> Ev kışın da kullanılacaksa panel açısı ve kapasitesi düşük güneşlenme günlerine göre planlanmalıdır.</li>
          <li><strong>Doğru Kablolama &amp; Koruma:</strong> DC sigorta, parafudr ve topraklama güvenliği asla ihmal edilmemelidir.</li>
        </ul>
      `,
    },
    'tarim-rehber': {
      title: 'Tarımsal Sulamada Güneş Enerjisi ile Mazot Giderine Son',
      html: `
        <img src="assets/images/service-tarimsal.jpg" alt="Tarımsal sulama solar rehber" />
        <p>Tarımsal üretimde sulama maliyetleri toplam işletme giderlerinin en büyük kalemlerinden biridir. Güneş enerjili sulama sistemleri, sulama ihtiyacının en yüksek olduğu yaz aylarında güneşlenmenin de zirvede olması sayesinde mükemmel bir uyum sağlar.</p>
        <h4>Aküsüz Sistem Avantajı</h4>
        <p>Solar pompa sürücüleri, güneş panellerinden gelen DC enerjiyi doğrudan pompanın ihtiyaç duyduğu AC frekansa dönüştürür. Akü bulunmadığı için yatırım maliyeti düşer ve periyodik akü yenileme masrafı ortadan kalkar.</p>
        <h4>Geri Dönüş Süresi</h4>
        <p>Mazotlu jeneratör kullanan tarım arazilerinde güneş enerjisine geçiş genellikle 1,5 ila 3 sulama sezonunda kendini tamamen amorti eder.</p>
      `,
    },
    'ev-rehber': {
      title: 'Evde Güneş Enerjisiyle Elektrikli Araç Şarj Etmek',
      html: `
        <img src="assets/images/slide-3-ev-carport.jpg" alt="Solar carport ve araç şarjı" />
        <p>Elektrikli aracınızı evinizdeki güneş enerjisi santralinden şarj etmek, kilometre başına ulaşım maliyetini geleneksel yakıtlara göre %85'in üzerinde azaltır.</p>
        <h4>Solar Fazlası Akıllı Şarj Modu</h4>
        <p>Yeni nesil akıllı AC şarj cihazları (Wallbox), evin tüketiminden artan güneş enerjisini anlık ölçer ve sadece bu fazla enerjiyle aracı şarj edebilir. Böylece şebekeden elektrik çekmeden aracınızı gün içinde ücretsiz doldurabilirsiniz.</p>
        <h4>Solar Carport Çözümü</h4>
        <p>Çatısında yeterli alan bulunmayan villalar ve iş yerleri için Solar Carport sistemleri, aracınızı güneş ve doludan koruyan modern bir sundurma görevi görürken aynı anda elektrik üretir.</p>
      `,
    },
    'mobil-rehber': {
      title: 'Karavan ve Teknelerde LiFePO4 Lityum Akü mü, Jel Akü mü?',
      html: `
        <img src="assets/images/service-karavan.jpg" alt="Karavan akü seçimi" />
        <p>Karavan ve tekne kullanıcılarının en çok kararsız kaldığı konu akü seçimidir. İlk alım maliyeti jel akülerde daha düşük görünse de gerçek kullanım performansı önemli farklar yaratır.</p>
        <ul>
          <li><strong>Kullanılabilir Kapasite:</strong> 200Ah jel akünün sağlıklı şekilde %50'si (100Ah) kullanılabilirken, 200Ah LiFePO4 akünün %90'ına yakını (180Ah) güvenle kullanılabilir.</li>
          <li><strong>Ağırlık Avantajı:</strong> LiFePO4 aküler eşdeğer kullanılabilir kapasitede yaklaşık 3 kat daha hafiftir.</li>
          <li><strong>Çevrim Ömrü:</strong> Jel aküler 500–800 çevrim sunarken LiFePO4 aküler 4000+ çevrimle 8–10 yılı aşkın kullanım ömrü sağlar.</li>
        </ul>
      `,
    },
    'bakim-rehber': {
      title: 'Güneş Panellerinin Verimini 25 Yıl Boyunca Korumak İçin İpuçları',
      html: `
        <img src="assets/images/slide-2-montaj.jpg" alt="Güneş paneli bakımı" />
        <p>Güneş enerjisi sistemleri hareketli parça içermediği için çok düşük bakım gerektirir; ancak basit periyodik kontroller yıllık üretimi %8–12 oranında artırabilir.</p>
        <ul>
          <li><strong>Mevsimsel Temizlik:</strong> Özellikle polen ve toz dönemlerinin ardından panellerin saf/yumuşak suyla sabah erken saatlerde temizlenmesi verimi yükseltir.</li>
          <li><strong>Uzaktan Üretim Takibi:</strong> İnvertör mobil uygulaması üzerinden günlük üretim eğrilerini izlemek olası bir arızayı anında fark etmenizi sağlar.</li>
          <li><strong>Yıllık Elektrik Kontrolü:</strong> DC/AC bağlantı terminalleri ve koruma elemanlarının yılda bir kez uzman teknisyenlerce kontrol edilmesi sistem ömrünü uzatır.</li>
        </ul>
      `,
    },
  };

  function openModal(key) {
    const data = modalContentData[key];
    if (!modal || !data) return;
    modalTitle.textContent = data.title;
    modalBody.innerHTML = data.html;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-article]').forEach((btn) => {
    btn.addEventListener('click', () => openModal(btn.dataset.article));
  });

  document.querySelectorAll('[data-service-modal]').forEach((btn) => {
    btn.addEventListener('click', () => openModal(btn.dataset.serviceModal));
  });

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      setDrawerOpen(false);
    }
  });

  /* ------------------------------------------------------------------------
     9. Free Quote Form Validation & Feedback
     ------------------------------------------------------------------------ */
  const quoteForm = document.getElementById('quoteForm');
  const formStatus = document.getElementById('formStatus');

  if (quoteForm && formStatus) {
    quoteForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('fName').value.trim();
      const phone = document.getElementById('fPhone').value.trim();
      const city = document.getElementById('fCity').value.trim();
      const service = document.getElementById('fService').value;

      if (!name || !phone || !city) {
        formStatus.className = 'form-status';
        formStatus.style.display = 'block';
        formStatus.style.background = '#fef2f2';
        formStatus.style.color = '#991b1b';
        formStatus.style.border = '1px solid #fecaca';
        formStatus.textContent = 'Lütfen ad soyad, telefon ve il/ilçe alanlarını eksiksiz doldurun.';
        return;
      }

      formStatus.style = '';
      formStatus.className = 'form-status success';
      formStatus.textContent = `Teşekkürler ${name}! "${service}" talebiniz (${city}) başarıyla alındı. Mühendislik ekibimiz ${phone} numarasından en kısa sürede sizinle iletişime geçecektir.`;
      quoteForm.reset();
    });
  }
})();
