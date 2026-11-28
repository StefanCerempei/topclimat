// Traducerile site-ului public (RO / RU) și ajutoarele pentru linkuri.
// Româna e la rădăcină (/catalog), rusa sub /ru (/ru/catalog) — bine pentru Google.
import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSite } from './context/SiteContext';

const ro = {
    nav: { catalog: 'Catalog', services: 'Servicii', booking: 'Programare', contact: 'Contact', cart: 'Coș' },
    common: {
        lei: 'lei',
        from: 'de la',
        free: 'gratuit',
        loading: 'Se încarcă…',
        call: 'Sună',
        details: 'Detalii',
        addToCart: 'Adaugă în coș',
        added: 'În coș',
        orderNow: 'Comandă',
        back: 'Înapoi',
        perUnit: 'per aparat',
        inverter: 'Inverter',
        onOff: 'On/Off',
        wifi: 'Wi-Fi',
        upTo: 'până la',
        m2: 'm²',
        stock: { in_stock: 'În stoc', on_order: 'La comandă', out: 'Stoc epuizat' },
        required: 'Câmp obligatoriu',
        invalidPhone: 'Introdu un număr din Moldova, ex. 061 141 157',
        invalidEmail: 'Adresa de email nu e validă',
        error: 'Ceva n-a mers. Încearcă din nou sau sună-ne.'
    },
    hours: 'L–V 8:00–19:00 · S 9:00–15:00',
    home: {
        title: 'Aer condiționat potrivit pentru camera ta, montat de noi.',
        lead: 'Vindem, montăm și întreținem aparate MDV, Midea, Hyundai și Vivax în Chișinău și împrejurimi.',
        finderTitle: 'Ce suprafață are camera?',
        finderHint: 'Mută cursorul. Îți arătăm puterea potrivită și aparatele care o au.',
        recommended: 'Recomandat',
        matches: (n) => (n === 1 ? '1 aparat potrivit' : `${n} aparate potrivite`),
        seeAll: 'Vezi toate aparatele potrivite',
        noMatch: 'Pentru această suprafață îți facem o ofertă la telefon.',
        heatNote: 'Aparatele inverter încălzesc eficient și iarna, până la −15 °C.',
        servicesTitle: 'Ce facem',
        servicesLead: 'Prețuri orientative. Prețul final îl confirmăm înainte de lucrare.',
        featuredTitle: 'Aparate cerute acum',
        howTitle: 'Cum decurge montajul',
        how: [
            ['Alegi aparatul', 'Online sau la telefon. Te ajutăm cu puterea potrivită.'],
            ['Alegi ziua și ora', 'Vezi orele libere și rezervi direct pe site.'],
            ['Montăm în 2–4 ore', 'Echipa vine cu tot ce trebuie, curăță după ea și verifică funcționarea.'],
            ['Plătești la final', 'Numerar, card sau transfer, după ce aparatul merge.']
        ],
        trust: [
            ['Garanție 3 ani', 'la aparat, plus 1 an la montaj'],
            ['Montaj autorizat', 'tehnicieni cu experiență, după standardele producătorului'],
            ['Service 24/7', 'pentru urgențe la aparatele montate de noi']
        ],
        ctaTitle: 'Nu știi ce să alegi?',
        ctaText: 'Sună-ne sau cere o vizită gratuită de evaluare. Venim, măsurăm și îți spunem exact ce ai nevoie.',
        ctaBook: 'Cere vizită gratuită'
    },
    catalog: {
        title: 'Aparate de aer condiționat',
        count: (n) => (n === 1 ? '1 aparat' : `${n} aparate`),
        filters: 'Filtre',
        brand: 'Producător',
        power: 'Putere',
        energy: 'Clasă energetică',
        type: 'Tip',
        onlyInverter: 'Doar inverter',
        onlyWifi: 'Cu Wi-Fi',
        area: 'Suprafața camerei',
        anyArea: 'Orice suprafață',
        reset: 'Șterge filtrele',
        sort: 'Ordonează',
        sorts: { popular: 'Recomandate', price_asc: 'Preț crescător', price_desc: 'Preț descrescător', btu_asc: 'Putere' },
        empty: 'Niciun aparat nu se potrivește filtrelor.',
        prev: 'Anterior',
        next: 'Următor',
        showResults: 'Arată rezultatele'
    },
    product: {
        specs: 'Caracteristici',
        power: 'Putere',
        area: 'Suprafață recomandată',
        energy: 'Clasă energetică',
        type: 'Compresor',
        installation: 'Montaj standard',
        installationNote: 'Traseu până la 3 m, consolă și găurire incluse.',
        withInstall: 'Cu montaj',
        payOnDelivery: 'Plata la livrare sau după montaj',
        delivery: 'Livrare gratuită în Chișinău',
        related: 'Aparate similare',
        notFound: 'Produsul nu există sau nu mai e disponibil.',
        toCatalog: 'Înapoi la catalog'
    },
    services: {
        title: 'Servicii',
        lead: 'Lucrăm în Chișinău și în localitățile din jur. Tehnicianul te sună înainte de deplasare.',
        book: 'Programează',
        names: {
            installation: 'Montaj aer condiționat',
            maintenance: 'Mentenanță și igienizare',
            repair: 'Reparație',
            refill: 'Încărcare freon',
            dismantling: 'Demontare',
            survey: 'Vizită de evaluare'
        },
        desc: {
            installation: 'Montaj standard cu traseu până la 3 m, consolă, golire cu vacuum și test de funcționare.',
            maintenance: 'Curățarea filtrelor și a schimbătorului, dezinfectare, verificarea presiunii. Recomandat o dată pe an.',
            repair: 'Diagnostic la domiciliu. Prețul reparației îl afli înainte să începem.',
            refill: 'Căutarea scurgerilor și încărcare cu freon R32 / R410A.',
            dismantling: 'Demontare atentă, cu recuperarea freonului — de exemplu, la mutare.',
            survey: 'Venim, măsurăm camera și îți recomandăm aparatul și locul de montaj.'
        }
    },
    booking: {
        title: 'Programează o lucrare',
        lead: 'Alege serviciul și ora. Confirmăm la telefon în aceeași zi lucrătoare.',
        steps: ['Serviciu', 'Data și ora', 'Datele tale'],
        units: 'Câte aparate?',
        estimate: 'Estimare',
        pickDay: 'Alege ziua',
        pickTime: 'Alege ora',
        noSlots: 'Nicio oră liberă în această zi.',
        closed: 'Închis',
        full: 'Ocupat',
        continue: 'Continuă',
        name: 'Nume și prenume',
        phone: 'Telefon',
        email: 'Email (opțional)',
        address: 'Adresa lucrării',
        addressPh: 'Strada, nr., bloc, apartament, localitate',
        notes: 'Mențiuni (opțional)',
        notesPh: 'Etaj, acces, modelul aparatului…',
        submit: 'Confirmă programarea',
        summary: 'Programarea ta',
        when: 'Când'
    },
    cart: {
        title: 'Coșul tău',
        empty: 'Coșul e gol.',
        browse: 'Vezi catalogul',
        qty: 'Cantitate',
        remove: 'Elimină',
        products: 'Aparate',
        installation: 'Montaj',
        total: 'Total',
        withInstall: 'Vreau și montaj',
        withInstallHint: 'Montaj standard pentru fiecare aparat.',
        scheduleNow: 'Alege acum ziua montajului (opțional)',
        yourData: 'Datele de livrare',
        submit: 'Trimite comanda',
        payNote: 'Nu plătești nimic acum. Te sunăm pentru confirmare, iar plata se face la livrare sau după montaj.'
    },
    thanks: {
        title: 'Mulțumim!',
        order: 'Comanda ta are numărul',
        booking: 'Programarea ta are numărul',
        installAt: 'Montaj programat',
        next: 'Te sunăm în cel mult o zi lucrătoare pentru confirmare.',
        home: 'Înapoi la pagina principală'
    },
    contact: {
        title: 'Contact',
        lead: 'Răspundem la telefon în timpul programului. Mesajele de pe site le vedem în aceeași zi.',
        phone: 'Telefon',
        email: 'Email',
        address: 'Adresă',
        city: 'Chișinău, Republica Moldova',
        hoursLabel: 'Program',
        formTitle: 'Scrie-ne',
        message: 'Mesaj',
        send: 'Trimite mesajul',
        sent: 'Mesajul a fost trimis. Te contactăm curând.'
    },
    footer: {
        about: 'Vânzare, montaj și service de aer condiționat în Chișinău.',
        rights: 'Toate drepturile rezervate.'
    },
    notFound: { title: 'Pagina nu există', home: 'Mergi la pagina principală' }
};

const ru = {
    nav: { catalog: 'Каталог', services: 'Услуги', booking: 'Запись', contact: 'Контакты', cart: 'Корзина' },
    common: {
        lei: 'лей',
        from: 'от',
        free: 'бесплатно',
        loading: 'Загрузка…',
        call: 'Позвонить',
        details: 'Подробнее',
        addToCart: 'В корзину',
        added: 'В корзине',
        orderNow: 'Заказать',
        back: 'Назад',
        perUnit: 'за аппарат',
        inverter: 'Инвертор',
        onOff: 'On/Off',
        wifi: 'Wi-Fi',
        upTo: 'до',
        m2: 'м²',
        stock: { in_stock: 'В наличии', on_order: 'Под заказ', out: 'Нет в наличии' },
        required: 'Обязательное поле',
        invalidPhone: 'Введите молдавский номер, напр. 061 141 157',
        invalidEmail: 'Неверный email',
        error: 'Что-то пошло не так. Попробуйте ещё раз или позвоните нам.'
    },
    hours: 'Пн–Пт 8:00–19:00 · Сб 9:00–15:00',
    home: {
        title: 'Кондиционер под вашу комнату — с нашим монтажом.',
        lead: 'Продаём, устанавливаем и обслуживаем кондиционеры MDV, Midea, Hyundai и Vivax в Кишинёве и пригородах.',
        finderTitle: 'Какая площадь комнаты?',
        finderHint: 'Передвиньте ползунок — покажем нужную мощность и подходящие модели.',
        recommended: 'Рекомендуем',
        matches: (n) => `Подходящих моделей: ${n}`,
        seeAll: 'Все подходящие модели',
        noMatch: 'Для такой площади подготовим предложение по телефону.',
        heatNote: 'Инверторные модели эффективно греют и зимой, до −15 °C.',
        servicesTitle: 'Что мы делаем',
        servicesLead: 'Ориентировочные цены. Окончательную цену согласуем до начала работ.',
        featuredTitle: 'Популярные модели',
        howTitle: 'Как проходит монтаж',
        how: [
            ['Выбираете модель', 'Онлайн или по телефону. Поможем подобрать мощность.'],
            ['Выбираете день и время', 'Свободные часы видны на сайте — бронируйте сразу.'],
            ['Монтаж за 2–4 часа', 'Бригада приезжает со всем необходимым, убирает за собой и проверяет работу.'],
            ['Оплата в конце', 'Наличными, картой или переводом — когда всё работает.']
        ],
        trust: [
            ['Гарантия 3 года', 'на аппарат и 1 год на монтаж'],
            ['Сертифицированный монтаж', 'опытные мастера, по стандартам производителя'],
            ['Сервис 24/7', 'срочные выезды для установленных нами кондиционеров']
        ],
        ctaTitle: 'Не знаете, что выбрать?',
        ctaText: 'Позвоните или закажите бесплатный выезд. Приедем, замерим и скажем, что именно нужно.',
        ctaBook: 'Бесплатный выезд'
    },
    catalog: {
        title: 'Кондиционеры',
        count: (n) => `Моделей: ${n}`,
        filters: 'Фильтры',
        brand: 'Производитель',
        power: 'Мощность',
        energy: 'Энергокласс',
        type: 'Тип',
        onlyInverter: 'Только инвертор',
        onlyWifi: 'С Wi-Fi',
        area: 'Площадь комнаты',
        anyArea: 'Любая площадь',
        reset: 'Сбросить фильтры',
        sort: 'Сортировка',
        sorts: { popular: 'Рекомендуемые', price_asc: 'Сначала дешевле', price_desc: 'Сначала дороже', btu_asc: 'По мощности' },
        empty: 'Нет моделей под выбранные фильтры.',
        prev: 'Назад',
        next: 'Далее',
        showResults: 'Показать'
    },
    product: {
        specs: 'Характеристики',
        power: 'Мощность',
        area: 'Рекомендуемая площадь',
        energy: 'Энергокласс',
        type: 'Компрессор',
        installation: 'Стандартный монтаж',
        installationNote: 'Трасса до 3 м, кронштейн и сверление включены.',
        withInstall: 'С монтажом',
        payOnDelivery: 'Оплата при доставке или после монтажа',
        delivery: 'Бесплатная доставка по Кишинёву',
        related: 'Похожие модели',
        notFound: 'Товар не найден или больше недоступен.',
        toCatalog: 'В каталог'
    },
    services: {
        title: 'Услуги',
        lead: 'Работаем в Кишинёве и пригородах. Мастер звонит перед выездом.',
        book: 'Записаться',
        names: {
            installation: 'Монтаж кондиционера',
            maintenance: 'Обслуживание и чистка',
            repair: 'Ремонт',
            refill: 'Заправка фреоном',
            dismantling: 'Демонтаж',
            survey: 'Выезд на оценку'
        },
        desc: {
            installation: 'Стандартный монтаж: трасса до 3 м, кронштейн, вакуумирование и проверка работы.',
            maintenance: 'Чистка фильтров и теплообменника, дезинфекция, проверка давления. Рекомендуем раз в год.',
            repair: 'Диагностика на дому. Стоимость ремонта узнаете до начала работ.',
            refill: 'Поиск утечек и заправка фреоном R32 / R410A.',
            dismantling: 'Аккуратный демонтаж со сбором фреона — например, при переезде.',
            survey: 'Приедем, замерим комнату и подскажем модель и место установки.'
        }
    },
    booking: {
        title: 'Запись на услугу',
        lead: 'Выберите услугу и время. Подтвердим по телефону в тот же рабочий день.',
        steps: ['Услуга', 'Дата и время', 'Ваши данные'],
        units: 'Сколько аппаратов?',
        estimate: 'Ориентировочно',
        pickDay: 'Выберите день',
        pickTime: 'Выберите время',
        noSlots: 'В этот день нет свободного времени.',
        closed: 'Выходной',
        full: 'Занято',
        continue: 'Далее',
        name: 'Имя и фамилия',
        phone: 'Телефон',
        email: 'Email (необязательно)',
        address: 'Адрес',
        addressPh: 'Улица, дом, подъезд, квартира, населённый пункт',
        notes: 'Комментарий (необязательно)',
        notesPh: 'Этаж, доступ, модель кондиционера…',
        submit: 'Подтвердить запись',
        summary: 'Ваша запись',
        when: 'Когда'
    },
    cart: {
        title: 'Корзина',
        empty: 'Корзина пуста.',
        browse: 'Перейти в каталог',
        qty: 'Количество',
        remove: 'Удалить',
        products: 'Кондиционеры',
        installation: 'Монтаж',
        total: 'Итого',
        withInstall: 'Нужен монтаж',
        withInstallHint: 'Стандартный монтаж для каждого аппарата.',
        scheduleNow: 'Выбрать день монтажа сейчас (необязательно)',
        yourData: 'Данные для доставки',
        submit: 'Оформить заказ',
        payNote: 'Сейчас платить не нужно. Мы позвоним для подтверждения, оплата — при доставке или после монтажа.'
    },
    thanks: {
        title: 'Спасибо!',
        order: 'Номер вашего заказа',
        booking: 'Номер вашей записи',
        installAt: 'Монтаж запланирован',
        next: 'Мы позвоним в течение одного рабочего дня для подтверждения.',
        home: 'На главную'
    },
    contact: {
        title: 'Контакты',
        lead: 'Отвечаем на звонки в рабочее время. Сообщения с сайта читаем в тот же день.',
        phone: 'Телефон',
        email: 'Email',
        address: 'Адрес',
        city: 'Кишинёв, Республика Молдова',
        hoursLabel: 'Режим работы',
        formTitle: 'Напишите нам',
        message: 'Сообщение',
        send: 'Отправить',
        sent: 'Сообщение отправлено. Скоро свяжемся с вами.'
    },
    footer: {
        about: 'Продажа, монтаж и обслуживание кондиционеров в Кишинёве.',
        rights: 'Все права защищены.'
    },
    notFound: { title: 'Страница не найдена', home: 'На главную' }
};

export const DICTS = { ro, ru };

/** Datele firmei din Setări (telefon, email, rețele). */
export function useCompany() {
    return useSite().company;
}

/** Copie adâncă a dicționarului (obiecte și liste); funcțiile, ca t.catalog.count, rămân aceleași. */
function deepCopy(v) {
    if (Array.isArray(v)) return v.map(deepCopy);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepCopy(x)]));
    return v;
}

/** Aplică textele editate din panou ('home.trust.0.1' → t.home.trust[0][1]) peste cele implicite. */
function applyOverrides(base, overrides) {
    const keys = Object.keys(overrides || {});
    if (!keys.length) return base;
    const copy = deepCopy(base);
    for (const key of keys) {
        const parts = key.split('.');
        let node = copy;
        for (const part of parts.slice(0, -1)) node = node && typeof node === 'object' ? node[part] : undefined;
        const last = parts[parts.length - 1];
        // Doar texte existente: o cheie greșită sau veche nu strică site-ul
        if (node && typeof node === 'object' && typeof node[last] === 'string') node[last] = overrides[key];
    }
    return copy;
}

/** Numele / descrierea unui serviciu în limba curentă. */
export const serviceName = (s, lang) => (lang === 'ru' ? s.nameRu : s.nameRo);
export const serviceDesc = (s, lang) => (lang === 'ru' ? s.descRu : s.descRo);

export function langFromPath(pathname) {
    return pathname === '/ru' || pathname.startsWith('/ru/') ? 'ru' : 'ro';
}

/** { lang, t, p, other } — t = dicționarul, p('/catalog') = link în limba curentă */
export function useLang() {
    const { pathname, search } = useLocation();
    const lang = langFromPath(pathname);
    const site = useSite();
    const t = useMemo(() => {
        const dict = applyOverrides(DICTS[lang], site.content?.[lang]);
        const c = site.company;
        return {
            ...dict,
            hours: lang === 'ru' ? c.hoursRu : c.hoursRo,
            contact: { ...dict.contact, city: lang === 'ru' ? c.addressRu : c.addressRo }
        };
    }, [lang, site]);
    const p = (path) => (lang === 'ru' ? (path === '/' ? '/ru' : `/ru${path}`) : path);
    const bare = lang === 'ru' ? pathname.slice(3) || '/' : pathname;
    const other = (lang === 'ru' ? bare : bare === '/' ? '/ru' : `/ru${bare}`) + search;
    return { lang, t, p, other };
}

export function useGo() {
    const navigate = useNavigate();
    const { p } = useLang();
    return (path, opts) => navigate(p(path), opts);
}

export const fmtLei = (n) => new Intl.NumberFormat('ro-MD').format(n).replace(/\./g, ' ');
export const fmtBtu = (n) => new Intl.NumberFormat('ro-MD').format(n).replace(/\./g, ' ');

export function fmtDay(day, lang, opts = { weekday: 'long', day: 'numeric', month: 'long' }) {
    return new Date(`${day}T12:00:00Z`).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'ro-RO', { ...opts, timeZone: 'UTC' });
}

/** Validare telefon Moldova (aceeași regulă ca pe server). */
export function isMdPhone(value) {
    let d = String(value || '').replace(/\D/g, '');
    if (d.startsWith('00373')) d = d.slice(5);
    else if (d.startsWith('373') && d.length === 11) d = d.slice(3);
    else if (d.startsWith('0') && d.length === 9) d = d.slice(1);
    return /^[2-9]\d{7}$/.test(d);
}

/** BTU recomandat pentru o suprafață (≈ 1 kW la 10 m², cu rezervă). */
export function btuForArea(m2) {
    if (m2 <= 21) return 7000;
    if (m2 <= 26) return 9000;
    if (m2 <= 36) return 12000;
    if (m2 <= 52) return 18000;
    if (m2 <= 70) return 24000;
    return null;
}
