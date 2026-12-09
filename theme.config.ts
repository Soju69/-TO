import studio from './content/studio.json'
import services from './content/services.json'
import classes from './content/class-options.json'
import sections from './content/sections.json'

const presets = {
  graphite: {
    neutral: ['#090909','#101111','#151616','#1e201f','#313431','#515551','#777e76','#a0a69e','#cdd1c8','#f0f2eb'],
    accent: '#d3ec89', accentInk: '#171e0b', danger: '#ffb2a7', border: 'rgba(255,255,255,.08)', scheme: 'dark',
  },
  light: {
    neutral: ['#f5f5ee','#fffefa','#eeeee7','#e7e8df','#d3d5ca','#a2a79d','#666f60','#565e51','#353b32','#1c2219'],
    accent: '#436214', accentInk: '#ffffff', danger: '#a82d21', border: 'rgba(8,18,8,.12)', scheme: 'light',
  },
  contrast: {
    neutral: ['#0c1012','#13191c','#1a2226','#273238','#35444c','#52646d','#788b94','#a7b7bf','#d3dce0','#f0f5f7'],
    accent: '#ffce80', accentInk: '#281604', danger: '#ffb2a7', border: 'rgba(255,255,255,.12)', scheme: 'dark',
  },
}

const preset: keyof typeof presets = 'graphite'

export type CatalogService = Omit<(typeof services)[number], 'dailyLimit' | 'fullDay'> & {dailyLimit?: number | null; fullDay?: boolean; photoUrl?: string; fixedPrice?: boolean; group?: string; searchTerms?: string[]}

export const theme = {
  preset,
  ...presets[preset],
  // accent: '#d3ec89',
  logo: '', // URL SVG or PNG. An empty value uses the wordmark.
  fonts: { heading: '"Manrope Variable", Arial, sans-serif', body: '"Onest Variable", Arial, sans-serif' },
  radius: 20,
  isDemo: true,
  studioSlug: 'pages-demo',
  contactOnly: false,
  galleryUrl: '',
  addressUrl: '',
  showCarClass: true,
  assetBase: '',
  liveHeroUrl: '',
  profileHero: '' as '' | 'ppf',
  livePushKey: '',
  liveHours: null as {weekday:number; opens:string; closes:string}[] | null,
  bookingEndpoint: '', // Production appointment service supporting the StudioRequest contract.
  metrikaId: 0,
  sections: { comparison: false, calculator: false, process: true, portfolio: false, reviews: false, guarantees: false, faq: false, consultation: true, booking: true, map: true },
  content: {
    studio, services: services as CatalogService[], classes,
    ...sections,
    reviews: sections.reviews as {name: string; text: string; rating?: number; photo?: string; source?: string}[],
    ratings: sections.ratings as {name: string; value: string; count?: number; url: string}[],
    partners: sections.partners as {name: string; url?: string}[],
  },
  copy: {
    book: 'Записаться', estimate: 'Рассчитать стоимость', services: 'Услуги',
    description: 'Пять способов сохранить автомобиль в отличной форме.',
    calculator: 'Узнайте стоимость',
    calculatorDescription: 'Выберите класс автомобиля и услугу. Точную цену согласуем после осмотра.',
    comparison: 'До и после',
    process: 'Как проходит визит',
    portfolio: 'Портфолио',
    portfolioDemo: 'Примеры работ',
    reviews: 'Отзывы о студии',
    guarantees: 'Гарантии и материалы',
    faq: 'Частые вопросы',
    location: 'Как нас найти',
    booking: 'Запись в студию',
    demo: 'Запись хранится в этом браузере. Введённые контакты не сохраняются.',
    nextSteps: 'Студия свяжется с вами для уточнения деталей. Время обратной связи смотрите в режиме работы.',
    successDemo: 'Запись сохранена в этом браузере. Статус можно посмотреть в разделе «Моя запись».',
    privacy: 'Политика обработки данных',
    privacyUrl: '',
  },
}
