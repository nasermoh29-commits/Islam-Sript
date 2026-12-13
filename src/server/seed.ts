import { count, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  channelStats,
  chapters,
  playlists,
  sections,
  users,
  videos,
  works,
} from '../db/schema.ts';
import { getAdminEmail } from './auth.ts';

const COVER_QURAN = '/src/assets/images/cover_quran_illumination_1797118773707.jpg';
const COVER_HADITH = '/src/assets/images/cover_hadith_parchment_1797118774663.jpg';
const COVER_HISTORY = '/src/assets/images/cover_history_astrolabe_1797118774661.jpg';
const COVER_COSMOS = '/src/assets/images/cover_cosmos_geometry_1797118774735.jpg';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

export async function runSeed(): Promise<void> {
  const existingSections = await db.select({ value: count() }).from(sections);
  const hasData = (existingSections[0]?.value ?? 0) > 0;

  // Ensure admin user placeholder exists for ADMIN_EMAIL
  const adminEmail = getAdminEmail();
  await db
    .insert(users)
    .values({
      uid: `admin_${adminEmail.replace(/[^a-z0-9]/gi, '_')}`,
      name: 'Muhammad Al-Amrani',
      email: adminEmail,
      provider: 'google',
      emailVerified: true,
      role: 'admin',
    })
    .onConflictDoNothing();

  // Ensure channel_stats row exists (counts start at 0 until YouTube Data API v3 sync runs)
  const handle = (process.env['YOUTUBE_CHANNEL_HANDLE'] || 'islamscript').replace(/^@/, '');
  await db
    .insert(channelStats)
    .values({
      channelHandle: handle,
      channelTitle: 'Islam Script',
      subscriberCount: 0,
      videoCount: 0,
      viewCount: 0,
      syncSource: 'seed',
    })
    .onConflictDoNothing();

  if (hasData) {
    return;
  }

  // 1. Seed Home Sections
  const sectionRows = await db
    .insert(sections)
    .values([
      {
        slug: 'featured-works',
        titleEn: 'Featured Works',
        titleAr: 'مختارات المكتبة',
        sortOrder: 1,
        kind: 'works',
        isVisibleOnHome: true,
      },
      {
        slug: 'quran',
        titleEn: "Qur'an",
        titleAr: 'القرآن الكريم',
        sortOrder: 2,
        kind: 'playlists',
        isVisibleOnHome: true,
      },
      {
        slug: 'hadith',
        titleEn: 'Hadith',
        titleAr: 'الحديث النبوي',
        sortOrder: 3,
        kind: 'playlists',
        isVisibleOnHome: true,
      },
      {
        slug: 'messengers-prophets',
        titleEn: 'Messengers & Prophets',
        titleAr: 'الأنبياء والرسل',
        sortOrder: 4,
        kind: 'playlists',
        isVisibleOnHome: true,
      },
      {
        slug: 'latest-videos',
        titleEn: 'Latest Videos',
        titleAr: 'أحدث المرئيات',
        sortOrder: 5,
        kind: 'videos',
        isVisibleOnHome: true,
      },
      {
        slug: 'shorts',
        titleEn: 'Shorts',
        titleAr: 'مقاطع قصيرة',
        sortOrder: 6,
        kind: 'shorts',
        isVisibleOnHome: true,
      },
      {
        slug: 'podcast-series',
        titleEn: 'Podcast Series',
        titleAr: 'سلاسل البودكاست',
        sortOrder: 7,
        kind: 'podcasts',
        isVisibleOnHome: true,
      },
    ])
    .returning();

  const sectionMap = new Map(sectionRows.map((s) => [s.slug, s.id]));

  // 2. Seed Works + 2 rich bilingual sample chapters
  const insertedWorks = await db
    .insert(works)
    .values([
      {
        slug: 'path-of-the-two-migrations',
        titleEn: 'The Path of the Two Migrations and the Gate of the Two Happinesses',
        titleAr: 'طريق الهجرتين وباب السعادتين',
        author: 'Imam Ibn Qayyim al-Jawziyya',
        authorAr: 'الإمام ابن قيم الجوزية',
        translator: 'Islam Script Editorial Edition',
        category: 'Spirituality & Sufism',
        description:
          'A classical treatise examining the inward journey of the heart toward God and the outward adherence to prophetic guidance, exploring how spiritual longing and disciplined knowledge unite.',
        coverImage: COVER_QURAN,
        language: 'English / Arabic',
        hasText: true,
        hasAudio: true,
        hasVideo: true,
        rightsNote: 'Public domain classical work · Original educational presentation by Islam Script',
        isFeatured: true,
        isPublished: true,
        sortOrder: 1,
      },
      {
        slug: 'the-seekers-quest',
        titleEn: "The Seeker's Quest",
        titleAr: 'مطلب السالكين',
        author: '',
        authorAr: '',
        translator: '',
        category: 'Spirituality & Sufism',
        description: '',
        coverImage: COVER_HADITH,
        language: 'English / Arabic',
        hasText: true,
        hasAudio: true,
        hasVideo: true,
        rightsNote: 'Original educational presentation by Islam Script',
        isFeatured: true,
        isPublished: true,
        sortOrder: 2,
      },
      {
        slug: 'friends-of-god-friends-of-satan',
        titleEn: 'Friends of God & Friends of Satan',
        titleAr: 'الفرقان بين أولياء الرحمن وأولياء الشيطان',
        author: 'Imam Ibn Taymiyyah',
        authorAr: 'شيخ الإسلام ابن تيمية',
        translator: '',
        category: "Scholars' Works",
        description: '',
        coverImage: COVER_HADITH,
        language: 'English',
        hasText: false,
        hasAudio: true,
        hasVideo: true,
        rightsNote: 'Educational audiobook edition by Islam Script',
        isFeatured: true,
        isPublished: true,
        sortOrder: 3,
      },
      {
        slug: 'refutation-of-logic',
        titleEn: 'Refutation of Logic',
        titleAr: 'الرد على المنطقيين',
        author: 'Imam Ibn Taymiyyah',
        authorAr: 'شيخ الإسلام ابن تيمية',
        translator: '',
        category: 'Philosophy',
        description: '',
        coverImage: COVER_COSMOS,
        language: 'English',
        hasText: true,
        hasAudio: true,
        hasVideo: true,
        rightsNote: 'Educational series by Islam Script',
        isFeatured: true,
        isPublished: true,
        sortOrder: 4,
      },
      {
        slug: 'quran-audio-english-edition',
        titleEn: "The Noble Qur'an — Complete English Audio & Reading",
        titleAr: 'القرآن الكريم — التلاوة والترجمة',
        author: '',
        authorAr: '',
        translator: '',
        category: "Qur'an",
        description: '',
        coverImage: COVER_QURAN,
        language: 'English / Arabic',
        hasText: true,
        hasAudio: true,
        hasVideo: true,
        rightsNote: 'Public domain / Open educational access',
        isFeatured: true,
        isPublished: true,
        sortOrder: 5,
      },
      {
        slug: 'history-battles-documentary-archive',
        titleEn: 'Classical Battles & Geopolitical Chronicles',
        titleAr: 'الغزوات والمعارك والخرائط التاريخية',
        author: '',
        authorAr: '',
        translator: '',
        category: 'History',
        description: '',
        coverImage: COVER_HISTORY,
        language: 'English',
        hasText: false,
        hasAudio: true,
        hasVideo: true,
        rightsNote: 'Original documentary production by Islam Script',
        isFeatured: false,
        isPublished: true,
        sortOrder: 6,
      },
    ])
    .returning();

  const mainWork = insertedWorks.find((w) => w.slug === 'path-of-the-two-migrations');
  if (mainWork) {
    await db.insert(chapters).values([
      {
        workId: mainWork.id,
        number: 1,
        titleEn: 'Chapter I: The Meaning of the Two Migrations',
        titleAr: 'الباب الأول: حقيقة الهجرتين',
        durationSeconds: 940,
        contentMarkdown: `## The First and Second Migrations

Every seeker upon the path of knowledge and spiritual clarity is called to two foundational migrations that remain alive in every era:

1. **The Migration of the Heart to God** through sincerity, humility, love, reliance, and turning inward from distraction toward the Creator.
2. **The Migration of Action to Prophetic Guidance** by grounding worship, ethics, and intellect in authentic revelation rather than passing conjecture.

> "He whose migration is to God and His Messenger, his migration is indeed to God and His Messenger."

### Why Both Migrations Must Unite

When inward devotion is separated from sound knowledge, the heart risks drifting into confusion. Conversely, when knowledge is gathered without inward humility and reflection, the intellect grows rigid and misses the living purpose of guidance.

In the classical tradition, scholars described these two dimensions as the **wings of the traveler**: discernment illuminates the path ahead, while sincerity supplies the strength to walk it steadily.`,
        contentArabic: `## حقيقة الهجرتين

اعلم أن الهجرة الحقيقية التي تلازم المؤمن في كل زمان ومكان هجرتان لا غنى للقلب عنهما في مسيره إلى الله تعالى:

١. **هجرة القلب إلى الله عز وجل**: بالإخلاص والإنابة والتوكل والمحبة والخشية، وتجريد القصد من شوائب الغفلة والهوى.

٢. **هجرة العمل إلى هدي النبوة**: بتحكيم الوحي الصحيح في الاعتقاد والعبادة والأخلاق، واتباع المنهج القويم بعيداً عن الظنون والأهواء.

> «فمن كانت هجرته إلى الله ورسوله فهجرته إلى الله ورسوله»

### اجتماع العلم والإخلاص

إن القلب إذا خلا من نور العلم تاه في مسالك الشبهات، وإذا جُمع العلم بغير خشوع وتزكية صار حجاباً عن روح المعرفة. ولذلك كان السلف يجمعون بين التحقيق العلمي والتهذيب الروحي، حتى تستقيم البصيرة ويثمر العمل.`,
      },
      {
        workId: mainWork.id,
        number: 2,
        titleEn: 'Chapter II: Poverty of the Heart and Contentment',
        titleAr: 'الباب الثاني: الفقر إلى الله والغنى به',
        durationSeconds: 1120,
        contentMarkdown: `## The Station of True Need

To recognize one's complete dependence upon the Creator is not weakness; rather, it is the threshold of spiritual freedom. When a person realizes that every breath, thought, and faculty is sustained from beyond themselves, anxiety over created things begins to loosen its grip.

### Three Signs of Contented Reflection

- **Tranquility in adversity**: seeing trials as teachers of patience rather than meaningless accidents.
- **Gratitude in abundance**: recognizing blessings as a trust to be shared with justice and mercy.
- **Steadfastness in study**: seeking wisdom not for display or argument, but for illumination of heart and conduct.

Through steady reading, attentive listening, and quiet contemplation, scattered impressions gradually settle into lasting understanding.`,
        contentArabic: `## مقام الفقر الصادق والغنى بالله

إن إدراك العبد لافتقاره الكامل إلى خالقه ليس ضعفاً، بل هو باب الحرية الحقيقية وكمال العبودية؛ إذ متى أيقن القلب أن كل نَفَسٍ ونعمةٍ إنما هي من فضل الله، تحرّر من التعلق بالمخلوقين.

### ثلاث علامات للقلب المطمئن

- **السكينة عند البلاء**: استقبال الشدائد بالصبر وحسن الظن والاعتبار.
- **الشكر عند الرخاء**: رؤية النعم أمانةً تُؤدّى بالعدل والرحمة والنفع.
- **الثبات في طلب الحكمة**: طلب العلم للعمل والتزكية لا للمراء والمباهاة.

وبالقراءة المتأنية، والاستماع الخاشع، والتدبر الصادق، تجتمع شتات المعاني في القلب فتثمر بصيرةً وهدىً.`,
      },
    ]);
  }

  const seekersWork = insertedWorks.find((w) => w.slug === 'the-seekers-quest');
  if (seekersWork) {
    await db.insert(chapters).values([
      {
        workId: seekersWork.id,
        number: 1,
        titleEn: 'Part 1: Awakening the Desire for Knowledge',
        titleAr: 'الفصل الأول: يقظة الهمة في طلب العلم',
        durationSeconds: 780,
        contentMarkdown: `## Awakening the Desire for Knowledge

Every enduring intellectual and spiritual journey begins with an honest question and a willingness to listen deeply. This chapter introduces the classical framework of reading, listening, and reflecting.`,
        contentArabic: `## يقظة الهمة في طلب العلم

تبدأ كل رحلة معرفية وروحية صادقة بسؤال واعٍ واستعدادٍ لحسن الاستماع والتأمل.`,
      },
    ]);
  }

  // 3. Seed ALL 19 Podcast Series (exact titles & categories from 4A)
  const podcastSeriesSeed = [
    // Qur'an & Tafsir
    {
      slug: 'quran-illustrated',
      youtubePlaylistId: 'seed-podcast-quran-illustrated',
      titleEn: "Qur'an Illustrated",
      titleAr: 'صور من القرآن',
      category: "Qur'an & Tafsir",
      videoCount: 43,
      coverImage: COVER_QURAN,
      sortOrder: 1,
    },
    {
      slug: 'in-the-shade-of-the-quran',
      youtubePlaylistId: 'seed-podcast-shade-of-quran',
      titleEn: "In the Shade of the Qur'an (Sayyid Qutb)",
      titleAr: 'في ظلال القرآن',
      category: "Qur'an & Tafsir",
      videoCount: 145,
      coverImage: COVER_QURAN,
      sortOrder: 2,
    },
    // Scholars & Thought
    {
      slug: 'imam-ibn-taymiyyah',
      youtubePlaylistId: 'seed-podcast-ibn-taymiyyah',
      titleEn: 'Imam Ibn Taymiyyah',
      titleAr: 'ابن تيمية',
      category: 'Scholars & Thought',
      videoCount: 28,
      coverImage: COVER_HADITH,
      sortOrder: 3,
    },
    {
      slug: 'abu-hamid-al-ghazali',
      youtubePlaylistId: 'seed-podcast-al-ghazali',
      titleEn: 'Abu Hamid al-Ghazali',
      titleAr: 'أبو حامد الغزالي',
      category: 'Scholars & Thought',
      videoCount: 13,
      coverImage: COVER_HADITH,
      sortOrder: 4,
    },
    {
      slug: 'abu-al-hasan-al-mawardi',
      youtubePlaylistId: 'seed-podcast-al-mawardi',
      titleEn: 'Abu al-Hasan al-Mawardi',
      titleAr: 'أبو الحسن الماوردي',
      category: 'Scholars & Thought',
      videoCount: 1,
      coverImage: COVER_HADITH,
      sortOrder: 5,
    },
    {
      slug: 'rumi',
      youtubePlaylistId: 'seed-podcast-rumi',
      titleEn: 'Rumi',
      titleAr: 'جلال الدين الرومي',
      category: 'Scholars & Thought',
      videoCount: 1,
      coverImage: COVER_QURAN,
      sortOrder: 6,
    },
    {
      slug: 'zaynab-al-ghazali',
      youtubePlaylistId: 'seed-podcast-zaynab-al-ghazali',
      titleEn: 'Zaynab al-Ghazali',
      titleAr: 'زينب الغزالي',
      category: 'Scholars & Thought',
      videoCount: 1,
      coverImage: COVER_HADITH,
      sortOrder: 7,
    },
    {
      slug: 'muhammad-al-ghazali',
      youtubePlaylistId: 'seed-podcast-muhammad-al-ghazali',
      titleEn: 'Muhammad al-Ghazali',
      titleAr: 'محمد الغزالي',
      category: 'Scholars & Thought',
      videoCount: 0,
      coverImage: COVER_HADITH,
      sortOrder: 8,
    },
    {
      slug: 'muhammad-abdullah-draz',
      youtubePlaylistId: 'seed-podcast-draz',
      titleEn: 'Muhammad Abdullah Draz',
      titleAr: 'محمد عبدالله دراز',
      category: 'Scholars & Thought',
      videoCount: 0,
      coverImage: COVER_HADITH,
      sortOrder: 9,
    },
    {
      slug: 'al-jahiz',
      youtubePlaylistId: 'seed-podcast-al-jahiz',
      titleEn: 'Al-Jahiz',
      titleAr: 'الجاحظ',
      category: 'Scholars & Thought',
      videoCount: 0,
      coverImage: COVER_HISTORY,
      sortOrder: 10,
    },
    // Hadith & Fiqh
    {
      slug: 'muwatta-malik',
      youtubePlaylistId: 'seed-podcast-muwatta-malik',
      titleEn: 'Muwatta Malik (Imam Malik)',
      titleAr: 'موطأ مالك',
      category: 'Hadith & Fiqh',
      videoCount: 2,
      coverImage: COVER_HADITH,
      sortOrder: 11,
    },
    {
      slug: 'compilation-of-the-two-sahihs',
      youtubePlaylistId: 'seed-podcast-two-sahihs',
      titleEn: 'Compilation of the Two Sahihs',
      titleAr: 'الجامع بين الصحيحين',
      category: 'Hadith & Fiqh',
      videoCount: 0,
      coverImage: COVER_HADITH,
      sortOrder: 12,
    },
    // Philosophy & Human Nature
    {
      slug: 'philosophy',
      youtubePlaylistId: 'seed-podcast-philosophy',
      titleEn: 'Philosophy',
      titleAr: 'الفلسفة',
      category: 'Philosophy & Human Nature',
      videoCount: 9,
      coverImage: COVER_COSMOS,
      sortOrder: 13,
    },
    {
      slug: 'human-nature',
      youtubePlaylistId: 'seed-podcast-human-nature',
      titleEn: 'Human Nature',
      titleAr: 'حقيقة الإنسان',
      category: 'Philosophy & Human Nature',
      videoCount: 11,
      coverImage: COVER_COSMOS,
      sortOrder: 14,
    },
    // Sufism
    {
      slug: 'sufism',
      youtubePlaylistId: 'seed-podcast-sufism',
      titleEn: 'Sufism',
      titleAr: 'الصوفية',
      category: 'Sufism',
      videoCount: 17,
      coverImage: COVER_QURAN,
      sortOrder: 15,
    },
    // History & Geopolitics
    {
      slug: 'battles',
      youtubePlaylistId: 'seed-podcast-battles',
      titleEn: 'Battles',
      titleAr: 'الغزوات والمعارك',
      category: 'History & Geopolitics',
      videoCount: 9,
      coverImage: COVER_HISTORY,
      sortOrder: 16,
    },
    {
      slug: 'maps-and-geopolitics',
      youtubePlaylistId: 'seed-podcast-maps-geopolitics',
      titleEn: 'Maps & Geopolitics',
      titleAr: 'خرائط وجغرافيا سياسية',
      category: 'History & Geopolitics',
      videoCount: 5,
      coverImage: COVER_HISTORY,
      sortOrder: 17,
    },
    // Comparative Religion
    {
      slug: 'people-of-the-book',
      youtubePlaylistId: 'seed-podcast-people-of-the-book',
      titleEn: 'People of the Book',
      titleAr: 'أهل الكتاب',
      category: 'Comparative Religion',
      videoCount: 8,
      coverImage: COVER_QURAN,
      sortOrder: 18,
    },
    // Science & Cosmos
    {
      slug: 'space',
      youtubePlaylistId: 'seed-podcast-space',
      titleEn: 'Space',
      titleAr: 'الكون',
      category: 'Science & Cosmos',
      videoCount: 8,
      coverImage: COVER_COSMOS,
      sortOrder: 19,
    },
  ];

  const podcastSectionId = sectionMap.get('podcast-series') ?? null;
  const insertedPodcasts = await db
    .insert(playlists)
    .values(
      podcastSeriesSeed.map((p) => ({
        ...p,
        sectionId: podcastSectionId,
        isPodcast: true,
        isCourse: false,
        description: '',
        lastUpdatedAt: new Date(Date.now() - p.sortOrder * 86400 * 1000),
      })),
    )
    .returning();

  // 4. Seed Playlist Shelves (4B)
  const quranSectionId = sectionMap.get('quran') ?? null;
  const hadithSectionId = sectionMap.get('hadith') ?? null;
  const prophetsSectionId = sectionMap.get('messengers-prophets') ?? null;

  const playlistShelvesSeed = [
    // Qur'an shelf
    {
      slug: 'quran-audio-english',
      youtubePlaylistId: 'seed-pl-quran-audio-en',
      sectionId: quranSectionId,
      titleEn: "Qur'an Audio – English",
      titleAr: 'القرآن الكريم باللغة الإنجليزية',
      category: "Qur'an",
      videoCount: 114,
      coverImage: COVER_QURAN,
      isCourse: false,
      sortOrder: 1,
    },
    {
      slug: 'quran-audio-arabic',
      youtubePlaylistId: 'seed-pl-quran-audio-ar',
      sectionId: quranSectionId,
      titleEn: "Qur'an Audio – Arabic",
      titleAr: 'القرآن الكريم باللغة العربية',
      category: "Qur'an",
      videoCount: 114,
      coverImage: COVER_QURAN,
      isCourse: false,
      sortOrder: 2,
    },
    {
      slug: 'quran-illustrated-playlist',
      youtubePlaylistId: 'seed-pl-quran-illustrated',
      sectionId: quranSectionId,
      titleEn: "Qur'an Illustrated",
      titleAr: 'صور من القرآن',
      category: "Qur'an",
      videoCount: 43,
      coverImage: COVER_QURAN,
      isCourse: true,
      sortOrder: 3,
    },
    {
      slug: 'in-the-shade-of-the-quran-playlist',
      youtubePlaylistId: 'seed-pl-shade-of-quran',
      sectionId: quranSectionId,
      titleEn: "In the Shade of the Qur'an",
      titleAr: 'في ظلال القرآن',
      category: "Qur'an",
      videoCount: 146,
      coverImage: COVER_QURAN,
      isCourse: true,
      sortOrder: 4,
    },
    {
      slug: 'the-great-exegesis-al-razi',
      youtubePlaylistId: 'seed-pl-great-exegesis-razi',
      sectionId: quranSectionId,
      titleEn: 'The Great Exegesis (Imam Fakhr al-Din al-Razi)',
      titleAr: 'التفسير الكبير — الإمام فخر الدين الرازي',
      category: "Qur'an",
      videoCount: 0,
      coverImage: COVER_QURAN,
      isCourse: true,
      sortOrder: 5,
    },
    {
      slug: 'tabari-exegesis',
      youtubePlaylistId: 'seed-pl-tabari-exegesis',
      sectionId: quranSectionId,
      titleEn: 'Tabari Exegesis (Imam Muhammad ibn Jarir al-Tabari)',
      titleAr: 'تفسير الطبري — الإمام محمد بن جرير الطبري',
      category: "Qur'an",
      videoCount: 0,
      coverImage: COVER_QURAN,
      isCourse: true,
      sortOrder: 6,
    },
    // Hadith shelf
    {
      slug: 'hadith-qudsi',
      youtubePlaylistId: 'seed-pl-hadith-qudsi',
      sectionId: hadithSectionId,
      titleEn: 'Hadith Qudsi',
      titleAr: 'الأحاديث القدسية',
      category: 'Hadith',
      videoCount: 40,
      coverImage: COVER_HADITH,
      isCourse: true,
      sortOrder: 1,
    },
    {
      slug: 'imam-an-nawawi',
      youtubePlaylistId: 'seed-pl-imam-nawawi',
      sectionId: hadithSectionId,
      titleEn: 'Imam An-Nawawi',
      titleAr: 'الإمام النووي',
      category: 'Hadith',
      videoCount: 42,
      coverImage: COVER_HADITH,
      isCourse: true,
      sortOrder: 2,
    },
    {
      slug: 'sahih-al-bukhari',
      youtubePlaylistId: 'seed-pl-sahih-bukhari',
      sectionId: hadithSectionId,
      titleEn: 'Sahih al-Bukhari',
      titleAr: 'صحيح البخاري',
      category: 'Hadith',
      videoCount: 0,
      coverImage: COVER_HADITH,
      isCourse: false,
      sortOrder: 3,
    },
    {
      slug: 'sahih-muslim',
      youtubePlaylistId: 'seed-pl-sahih-muslim',
      sectionId: hadithSectionId,
      titleEn: 'Sahih Muslim',
      titleAr: 'صحيح مسلم',
      category: 'Hadith',
      videoCount: 0,
      coverImage: COVER_HADITH,
      isCourse: false,
      sortOrder: 4,
    },
    {
      slug: 'sunan-an-nasai',
      youtubePlaylistId: 'seed-pl-sunan-nasai',
      sectionId: hadithSectionId,
      titleEn: "Sunan an-Nasa'i",
      titleAr: 'سنن النسائي',
      category: 'Hadith',
      videoCount: 0,
      coverImage: COVER_HADITH,
      isCourse: false,
      sortOrder: 5,
    },
    {
      slug: 'sunan-ibn-majah',
      youtubePlaylistId: 'seed-pl-sunan-ibn-majah',
      sectionId: hadithSectionId,
      titleEn: 'Sunan Ibn Majah',
      titleAr: 'سنن ابن ماجه',
      category: 'Hadith',
      videoCount: 0,
      coverImage: COVER_HADITH,
      isCourse: false,
      sortOrder: 6,
    },
    // Messengers & Prophets shelf
    {
      slug: 'jesus-testimony',
      youtubePlaylistId: 'seed-pl-jesus-testimony',
      sectionId: prophetsSectionId,
      titleEn: "Jesus' Testimony",
      titleAr: 'شهادة عيسى عليه السلام',
      category: 'Messengers & Prophets',
      videoCount: 0,
      coverImage: COVER_QURAN,
      isCourse: true,
      sortOrder: 1,
    },
    {
      slug: 'abraham-in-the-quran',
      youtubePlaylistId: 'seed-pl-abraham',
      sectionId: prophetsSectionId,
      titleEn: 'Abraham',
      titleAr: 'إبراهيم عليه السلام',
      category: 'Messengers & Prophets',
      videoCount: 0,
      coverImage: COVER_QURAN,
      isCourse: true,
      sortOrder: 2,
    },
    {
      slug: 'noah-in-the-quran',
      youtubePlaylistId: 'seed-pl-noah',
      sectionId: prophetsSectionId,
      titleEn: 'Noah',
      titleAr: 'نوح عليه السلام',
      category: 'Messengers & Prophets',
      videoCount: 0,
      coverImage: COVER_QURAN,
      isCourse: true,
      sortOrder: 3,
    },
    {
      slug: 'joseph-in-the-quran',
      youtubePlaylistId: 'seed-pl-joseph',
      sectionId: prophetsSectionId,
      titleEn: "Joseph in the Qur'an",
      titleAr: 'يوسف عليه السلام في القرآن',
      category: 'Messengers & Prophets',
      videoCount: 0,
      coverImage: COVER_QURAN,
      isCourse: true,
      sortOrder: 4,
    },
  ];

  await db.insert(playlists).values(
    playlistShelvesSeed.map((pl) => ({
      ...pl,
      isPodcast: false,
      description: '',
      lastUpdatedAt: new Date(Date.now() - pl.sortOrder * 2 * 86400 * 1000),
    })),
  );

  // 5. Seed initial Videos & Shorts fallback items (section 4C; replaced/enriched on YouTube API sync)
  const battlesPodcast = insertedPodcasts.find((p) => p.slug === 'battles');
  const mapsPodcast = insertedPodcasts.find((p) => p.slug === 'maps-and-geopolitics');
  const spacePodcast = insertedPodcasts.find((p) => p.slug === 'space');
  const ibnTaymiyyahPodcast = insertedPodcasts.find((p) => p.slug === 'imam-ibn-taymiyyah');

  await db.insert(videos).values([
    {
      youtubeVideoId: 'seed-vid-badr',
      playlistId: battlesPodcast?.id ?? null,
      title: 'The Battle of Badr — Documentary Film',
      titleAr: 'غزوة بدر الكبرى',
      description: '',
      thumbnail: COVER_HISTORY,
      type: 'video',
      category: 'Battles & History',
      episodeNumber: 1,
      durationSeconds: 1620,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 3 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-vid-uhud',
      playlistId: battlesPodcast?.id ?? null,
      title: 'The Battle of Uhud — Documentary Film',
      titleAr: 'غزوة أحد',
      description: '',
      thumbnail: COVER_HISTORY,
      type: 'video',
      category: 'Battles & History',
      episodeNumber: 2,
      durationSeconds: 1840,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 7 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-vid-baghdad-1258',
      playlistId: battlesPodcast?.id ?? null,
      title: 'The Mongol Invasion of Baghdad – 1258',
      titleAr: 'سقوط بغداد ١٢٥٨م',
      description: '',
      thumbnail: COVER_HISTORY,
      type: 'video',
      category: 'Battles & History',
      episodeNumber: 5,
      durationSeconds: 2140,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 12 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-vid-yarmouk',
      playlistId: mapsPodcast?.id ?? null,
      title: 'Yarmouk (636 CE) — Animated Map Explainer',
      titleAr: 'معركة اليرموك ٦٣٦م',
      description: '',
      thumbnail: COVER_HISTORY,
      type: 'video',
      category: 'Geopolitics',
      episodeNumber: 1,
      durationSeconds: 1185,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 16 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-vid-sykes-picot',
      playlistId: mapsPodcast?.id ?? null,
      title: 'The 1916 Sykes-Picot Map — Animated Explainer',
      titleAr: 'اتفاقية سايكس بيكو ١٩١٦',
      description: '',
      thumbnail: COVER_HISTORY,
      type: 'video',
      category: 'Geopolitics',
      episodeNumber: 4,
      durationSeconds: 980,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 21 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-vid-refutation-logic',
      playlistId: ibnTaymiyyahPodcast?.id ?? null,
      title: "Imam Ibn Taymiyyah's Refutation of Logic",
      titleAr: 'الرد على المنطقيين — ابن تيمية',
      description: '',
      thumbnail: COVER_COSMOS,
      type: 'video',
      category: 'Philosophy',
      episodeNumber: 1,
      durationSeconds: 2430,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 25 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-vid-space-cosmos',
      playlistId: spacePodcast?.id ?? null,
      title: 'Signs in the Horizons — Cosmos & Creation',
      titleAr: 'سنريهم آياتنا في الآفاق',
      description: '',
      thumbnail: COVER_COSMOS,
      type: 'video',
      category: 'Science',
      episodeNumber: 1,
      durationSeconds: 1320,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 30 * 86400 * 1000),
    },
    // Shorts (4C)
    {
      youtubeVideoId: 'seed-short-islamic-sects',
      title: 'Islamic Sects',
      titleAr: 'الفرق الإسلامية',
      description: '',
      thumbnail: COVER_HADITH,
      type: 'short',
      category: 'Scholars',
      durationSeconds: 55,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 2 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-short-foundations-religion',
      title: 'Foundations of Religion',
      titleAr: 'أصول الدين',
      description: '',
      thumbnail: COVER_QURAN,
      type: 'short',
      category: "Qur'an",
      durationSeconds: 58,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 4 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-short-niche-of-light',
      title: 'The Niche of Light',
      titleAr: 'آية النور',
      description: '',
      thumbnail: COVER_QURAN,
      type: 'short',
      category: "Qur'an",
      durationSeconds: 49,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 6 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-short-al-fatiha',
      title: 'Al-Fatiha',
      titleAr: 'سورة الفاتحة',
      description: '',
      thumbnail: COVER_QURAN,
      type: 'short',
      category: "Qur'an",
      durationSeconds: 52,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 8 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-short-rise-fall-islam',
      title: 'Rise & Fall of Islam',
      titleAr: 'صعود وسقوط الحضارة',
      description: '',
      thumbnail: COVER_HISTORY,
      type: 'short',
      category: 'Battles & History',
      durationSeconds: 59,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 10 * 86400 * 1000),
    },
    {
      youtubeVideoId: 'seed-short-this-religion',
      title: 'This Religion',
      titleAr: 'هذا الدين',
      description: '',
      thumbnail: COVER_HADITH,
      type: 'short',
      category: 'Scholars',
      durationSeconds: 47,
      viewCount: 0,
      publishedAt: new Date(Date.now() - 12 * 86400 * 1000),
    },
  ]);

  // Link sample chapter video if needed
  const baderCheck = await db.select().from(videos).where(eq(videos.youtubeVideoId, 'seed-vid-badr')).limit(1);
  if (baderCheck[0]) {
    // seeded cleanly
  }
}
