/* ==========================================================================
   Yaman Solar Enerji — Interactive Frontend Logic
   Slider, sticky header, project filter, FAQ & modals
   Hardened: zero innerHTML, zero inline style mutations (strict CSP ready)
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
    document.body.classList.toggle('no-scroll', open);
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
        // Restart CSS progress animation cleanly via class toggle (no inline style)
        const bar = t.querySelector('.slider-tab-progress');
        if (bar) {
          bar.classList.add('restart-anim');
          void bar.offsetWidth;
          bar.classList.remove('restart-anim');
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

    // Touch swipe support (ignores vertical page scrolling)
    let touchStartX = 0;
    let touchStartY = 0;
    heroSlider.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].clientX;
      touchStartY = e.changedTouches[0].clientY;
    }, { passive: true });

    heroSlider.addEventListener('touchend', (e) => {
      const diffX = e.changedTouches[0].clientX - touchStartX;
      const diffY = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(diffX) > 50 && Math.abs(diffX) > Math.abs(diffY) * 1.4) {
        goToSlide(diffX < 0 ? currentIndex + 1 : currentIndex - 1);
      }
    }, { passive: true });

    restartTimer();
  }

  /* ------------------------------------------------------------------------
     4. Project Gallery Filter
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
     5. FAQ Accordion (Pure CSS height transition — no inline style mutation)
     ------------------------------------------------------------------------ */
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach((item) => {
    const btn = item.querySelector('.faq-question');
    if (!btn) return;

    btn.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      faqItems.forEach((other) => {
        other.classList.remove('open');
        const otherBtn = other.querySelector('.faq-question');
        if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
      });

      if (!isOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ------------------------------------------------------------------------
     6. Shared Modal (Structured Safe DOM Rendering — Zero innerHTML)
     ------------------------------------------------------------------------ */
  const modal = document.getElementById('contentModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalCloseBtn = document.getElementById('modalCloseBtn');

  const modalContentData = {
    // Service Details
    villa: {
      title: 'Villa Çatı GES — Teknik Kapsam',
      image: { src: 'assets/images/slide-1-villa.jpg', alt: 'Villa çatı GES' },
      blocks: [
        { type: 'p', text: 'Villa ve müstakil konut projelerinde hem mimari estetiği hem de yıllık maksimum kWh verimini bir arada sunuyoruz. Kiremit, kenet, şıngıl veya düz teras çatılar için su yalıtımını bozmayan özel alüminyum montaj konstrüksiyonları kullanılır.' },
        { type: 'h4', text: 'Öne Çıkan Sistem Özellikleri' },
        {
          type: 'ul',
          items: [
            { label: 'Sistem Tipi:', text: 'On-Grid (Şebekeye Bağlı Mahsuplaşmalı) veya Hibrit (Lityum Bataryalı)' },
            { label: 'Kapasite Aralığı:', text: '5 kWp – 25 kWp konut çözümleri' },
            { label: 'Donanım:', text: 'Tier-1 N-Type / Monokristal paneller, yüksek verimli akıllı invertör' },
            { label: 'Garanti:', text: '25 yıl lineer panel performans garantisi, 10 yıl ürün ve işçilik güvencesi' },
          ],
        },
      ],
    },
    bagevi: {
      title: 'Bağ Evi & Off-Grid Sistemler — Teknik Kapsam',
      image: { src: 'assets/images/service-bag-evi.jpg', alt: 'Bağ evi solar sistemi' },
      blocks: [
        { type: 'p', text: 'Şebeke elektriğinin bulunmadığı bağ evleri, yayla evleri ve hobi bahçelerinde yılın 12 ayı kesintisiz elektrik sağlayan depolamalı sistemler tasarlıyoruz.' },
        { type: 'h4', text: 'Hazır Paket Seçenekleri' },
        {
          type: 'ul',
          items: [
            { label: 'Hafta Sonu Paketi (3 kW):', text: 'Aydınlatma, TV, buzdolabı, telefon/bilgisayar şarjı' },
            { label: 'Konfor Paketi (5 kW – 5 kWh LFP):', text: 'Buzdolabı, hidrofor, TV, çamaşır makinesi, küçük ev aletleri' },
            { label: 'Tam Yaşam Paketi (8–10 kW – 10+ kWh LFP):', text: 'Klima, bulaşık/çamaşır makinesi ve tüm ev yükleri' },
          ],
        },
      ],
    },
    karavan: {
      title: 'Karavan Solar Sistemleri — Teknik Kapsam',
      image: { src: 'assets/images/service-karavan.jpg', alt: 'Karavan güneş enerjisi' },
      blocks: [
        { type: 'p', text: 'Karavan tavan ölçülerine ve günlük tüketiminize özel, sürüş güvenliğine uygun, aerodinamik ve yüksek verimli mobil solar paketler kuruyoruz.' },
        {
          type: 'ul',
          items: [
            { label: 'Paneller:', text: '400W – 1200W monokristal sert veya ultra hafif esnek panel seçenekleri' },
            { label: 'Batarya:', text: '100Ah – 400Ah LiFePO4 (BMS korumalı) akü grupları' },
            { label: 'Şarj & Dönüşüm:', text: 'MPPT solar regülatör, DC-DC alternatör şarj cihazı ve tam sinüs invertör' },
          ],
        },
      ],
    },
    tekne: {
      title: 'Tekne & Marin Solar Sistemleri — Teknik Kapsam',
      image: { src: 'assets/images/service-tekne.jpg', alt: 'Tekne marin solar' },
      blocks: [
        { type: 'p', text: 'Deniz ortamının yüksek nem, tuz ve rüzgâr koşullarına tam dayanıklı marin güneş enerjisi sistemleriyle koylarda sessiz ve yakıtsız konaklama konforu.' },
        {
          type: 'ul',
          items: [
            { label: 'Koruma Sınıfı:', text: 'IP68 bağlantı kutusu, kalaylı marin solar kablo, 316L krom aksam' },
            { label: 'Montaj:', text: 'Radar kemeri, bimini üstü veya güverteye yürünebilir esnek panel uygulaması' },
            { label: 'Verimlilik:', text: 'Gölgelemeye karşı bypass diyotlu yüksek verimli hücre yapısı' },
          ],
        },
      ],
    },
    tarimsal: {
      title: 'Tarımsal Sulama Solar Sistemleri — Teknik Kapsam',
      image: { src: 'assets/images/service-tarimsal.jpg', alt: 'Tarımsal sulama solar' },
      blocks: [
        { type: 'p', text: 'Elektrik hattı çekme ve mazot giderini ortadan kaldıran, aküsüz yapısıyla uzun ömürlü solar dalgıç ve yüzey pompası sistemleri.' },
        {
          type: 'ul',
          items: [
            { label: 'Pompa Desteği:', text: '2 HP – 100 HP arası monofaze ve trifaze tüm pompalarla uyumlu' },
            { label: 'Sürücü Özellikleri:', text: 'MPPT takibi, kuru çalışma koruması, otomatik seviye şamandırası' },
            { label: 'Opsiyon:', text: 'İhtiyaç hâlinde şebeke veya jeneratör hibrit girişli çift kaynaklı çalışma' },
          ],
        },
      ],
    },
    aracsarj: {
      title: 'Araç Şarj İstasyonu & Solar Carport — Teknik Kapsam',
      image: { src: 'assets/images/slide-3-ev-carport.jpg', alt: 'Solar carport ve araç şarj' },
      blocks: [
        { type: 'p', text: 'Güneş enerjisi santralinizle doğrudan haberleşen akıllı elektrikli araç şarj istasyonları ve estetik Solar Carport yapılarıyla aracınızı neredeyse sıfır maliyetle şarj edin.' },
        {
          type: 'ul',
          items: [
            { label: 'Cihazlar:', text: '7.4 kW / 11 kW / 22 kW AC Wallbox ve ticari DC hızlı şarj istasyonları' },
            { label: 'Solar Entegrasyon:', text: 'Fazla güneş enerjisini otomatik algılayarak doğrudan araca aktarır' },
            { label: 'Güvenlik:', text: 'Tip B kaçak akım koruması, RFID kart ve mobil uygulama erişimi' },
          ],
        },
      ],
    },

    // Blog Articles
    'villa-rehber': {
      title: 'Villa Çatı GES Rehberi: Maliyet, Amortisman ve Mahsuplaşma',
      image: { src: 'assets/images/slide-1-villa.jpg', alt: 'Villa çatı GES rehberi' },
      blocks: [
        { type: 'p', text: 'Müstakil konutlarda artan elektrik tarifeleri ve elektrikli araç kullanımının yaygınlaşmasıyla birlikte çatı tipi güneş enerjisi sistemleri artık hem çevreci hem de yüksek getirili bir yatırım hâline geldi.' },
        { type: 'h4', text: '1. Doğru Güç Nasıl Hesaplanır?' },
        { type: 'p', text: 'Son 12 ayın elektrik faturalarındaki toplam kWh tüketimi incelenir. Örneğin yıllık 14.000 kWh tüketen bir villa için Ege veya Marmara bölgesinde yaklaşık 9 – 10 kWp kurulu güç, yıllık elektrik ihtiyacının tamamına yakınını karşılayabilir.' },
        { type: 'h4', text: '2. On-Grid mi, Hibrit Sistem mi?' },
        { type: 'p', text: 'Şebeke kesintilerinin nadir olduğu bölgelerde On-Grid sistemler aylık mahsuplaşma ile en hızlı geri dönüşü sunar. Kesinti yaşanan veya gece de tamamen kendi ürettiği enerjiyi kullanmak isteyen villalarda ise LiFePO4 bataryalı hibrit sistemler öne çıkar.' },
        { type: 'h4', text: '3. Amortisman Süresi' },
        { type: 'p', text: 'Kaliteli bileşenlerle kurulan bir villa GES sistemi ortalama 3,5 – 5 yılda kendini amorti eder ve 25 yılı aşan panel ömrü boyunca yüksek tasarruf üretmeye devam eder.' },
      ],
    },
    'bagevi-rehber': {
      title: 'Bağ Evleri İçin Off-Grid Sistem Seçerken 5 Kritik Kriter',
      image: { src: 'assets/images/service-bag-evi.jpg', alt: 'Bağ evi off-grid sistem' },
      blocks: [
        { type: 'p', text: 'Şebeke elektriğinin bulunmadığı bağ evlerinde doğru boyutlandırılmamış bir sistem, akşam saatlerinde enerjinin tükenmesine neden olabilir. İşte kurulum öncesi dikkat etmeniz gereken 5 temel nokta:' },
        {
          type: 'ul',
          items: [
            { label: 'Günlük Tüketim Listesi:', text: 'Buzdolabı, hidrofor, aydınlatma ve TV gibi cihazların günlük çalışma saatleri net çıkarılmalıdır.' },
            { label: 'İnvertör Demeraj Gücü:', text: 'Hidrofor ve buzdolabı motorları ilk kalkışta anlık yüksek akım çeker; tam sinüs akıllı invertör seçilmelidir.' },
            { label: 'Lityum (LiFePO4) Batarya Tercihi:', text: 'Uzun ömürlü ve derin deşarja dayanıklı bataryalar uzun vadede çok daha ekonomiktir.' },
            { label: 'Kış Ayları Hesabı:', text: 'Ev kışın da kullanılacaksa panel açısı ve kapasitesi düşük güneşlenme günlerine göre planlanmalıdır.' },
            { label: 'Doğru Kablolama & Koruma:', text: 'DC sigorta, parafudr ve topraklama güvenliği asla ihmal edilmemelidir.' },
          ],
        },
      ],
    },
    'tarim-rehber': {
      title: 'Tarımsal Sulamada Güneş Enerjisi ile Mazot Giderine Son',
      image: { src: 'assets/images/service-tarimsal.jpg', alt: 'Tarımsal sulama solar rehber' },
      blocks: [
        { type: 'p', text: 'Tarımsal üretimde sulama maliyetleri toplam işletme giderlerinin en büyük kalemlerinden biridir. Güneş enerjili sulama sistemleri, sulama ihtiyacının en yüksek olduğu yaz aylarında güneşlenmenin de zirvede olması sayesinde mükemmel bir uyum sağlar.' },
        { type: 'h4', text: 'Aküsüz Sistem Avantajı' },
        { type: 'p', text: 'Solar pompa sürücüleri, güneş panellerinden gelen DC enerjiyi doğrudan pompanın ihtiyaç duyduğu AC frekansa dönüştürür. Akü bulunmadığı için yatırım maliyeti düşer ve periyodik akü yenileme masrafı ortadan kalkar.' },
        { type: 'h4', text: 'Geri Dönüş Süresi' },
        { type: 'p', text: 'Mazotlu jeneratör kullanan tarım arazilerinde güneş enerjisine geçiş genellikle 1,5 ila 3 sulama sezonunda kendini tamamen amorti eder.' },
      ],
    },
    'ev-rehber': {
      title: 'Evde Güneş Enerjisiyle Elektrikli Araç Şarj Etmek',
      image: { src: 'assets/images/slide-3-ev-carport.jpg', alt: 'Solar carport ve araç şarjı' },
      blocks: [
        { type: 'p', text: "Elektrikli aracınızı evinizdeki güneş enerjisi santralinden şarj etmek, kilometre başına ulaşım maliyetini geleneksel yakıtlara göre %85'in üzerinde azaltır." },
        { type: 'h4', text: 'Solar Fazlası Akıllı Şarj Modu' },
        { type: 'p', text: 'Yeni nesil akıllı AC şarj cihazları (Wallbox), evin tüketiminden artan güneş enerjisini anlık ölçer ve sadece bu fazla enerjiyle aracı şarj edebilir. Böylece şebekeden elektrik çekmeden aracınızı gün içinde ücretsiz doldurabilirsiniz.' },
        { type: 'h4', text: 'Solar Carport Çözümü' },
        { type: 'p', text: 'Çatısında yeterli alan bulunmayan villalar ve iş yerleri için Solar Carport sistemleri, aracınızı güneş ve doludan koruyan modern bir sundurma görevi görürken aynı anda elektrik üretir.' },
      ],
    },
    'mobil-rehber': {
      title: 'Karavan ve Teknelerde LiFePO4 Lityum Akü mü, Jel Akü mü?',
      image: { src: 'assets/images/service-karavan.jpg', alt: 'Karavan akü seçimi' },
      blocks: [
        { type: 'p', text: 'Karavan ve tekne kullanıcılarının en çok kararsız kaldığı konu akü seçimidir. İlk alım maliyeti jel akülerde daha düşük görünse de gerçek kullanım performansı önemli farklar yaratır.' },
        {
          type: 'ul',
          items: [
            { label: 'Kullanılabilir Kapasite:', text: "200Ah jel akünün sağlıklı şekilde %50'si (100Ah) kullanılabilirken, 200Ah LiFePO4 akünün %90'ına yakını (180Ah) güvenle kullanılabilir." },
            { label: 'Ağırlık Avantajı:', text: 'LiFePO4 aküler eşdeğer kullanılabilir kapasitede yaklaşık 3 kat daha hafiftir.' },
            { label: 'Çevrim Ömrü:', text: 'Jel aküler 500–800 çevrim sunarken LiFePO4 aküler 4000+ çevrimle 8–10 yılı aşkın kullanım ömrü sağlar.' },
          ],
        },
      ],
    },
    'bakim-rehber': {
      title: 'Güneş Panellerinin Verimini 25 Yıl Boyunca Korumak İçin İpuçları',
      image: { src: 'assets/images/slide-2-montaj.jpg', alt: 'Güneş paneli bakımı' },
      blocks: [
        { type: 'p', text: 'Güneş enerjisi sistemleri hareketli parça içermediği için çok düşük bakım gerektirir; ancak basit periyodik kontroller yıllık üretimi %8–12 oranında artırabilir.' },
        {
          type: 'ul',
          items: [
            { label: 'Mevsimsel Temizlik:', text: 'Özellikle polen ve toz dönemlerinin ardından panellerin saf/yumuşak suyla sabah erken saatlerde temizlenmesi verimi yükseltir.' },
            { label: 'Uzaktan Üretim Takibi:', text: 'İnvertör mobil uygulaması üzerinden günlük üretim eğrilerini izlemek olası bir arızayı anında fark etmenizi sağlar.' },
            { label: 'Yıllık Elektrik Kontrolü:', text: 'DC/AC bağlantı terminalleri ve koruma elemanlarının yılda bir kez uzman teknisyenlerce kontrol edilmesi sistem ömrünü uzatır.' },
          ],
        },
      ],
    },
  };

  function renderModalContent(data) {
    const fragment = document.createDocumentFragment();

    if (data.image && data.image.src) {
      const img = document.createElement('img');
      img.src = data.image.src;
      img.alt = data.image.alt || '';
      fragment.appendChild(img);
    }

    (data.blocks || []).forEach((block) => {
      if (block.type === 'p') {
        const p = document.createElement('p');
        p.textContent = block.text;
        fragment.appendChild(p);
      } else if (block.type === 'h4') {
        const h4 = document.createElement('h4');
        h4.textContent = block.text;
        fragment.appendChild(h4);
      } else if (block.type === 'ul' && Array.isArray(block.items)) {
        const ul = document.createElement('ul');
        block.items.forEach((item) => {
          const li = document.createElement('li');
          if (item.label) {
            const strong = document.createElement('strong');
            strong.textContent = item.label;
            li.appendChild(strong);
            li.appendChild(document.createTextNode(' '));
          }
          li.appendChild(document.createTextNode(item.text));
          ul.appendChild(li);
        });
        fragment.appendChild(ul);
      }
    });

    modalBody.replaceChildren(fragment);
  }

  function openModal(key) {
    if (!Object.prototype.hasOwnProperty.call(modalContentData, key)) return;
    const data = modalContentData[key];
    if (!modal || !data) return;
    modalTitle.textContent = data.title;
    renderModalContent(data);
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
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
})();
