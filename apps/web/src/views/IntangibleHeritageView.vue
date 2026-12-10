<template>
  <main class="culture-chapter heritage-catalog">
    <CultureChapterHeader kind="heritage" />

    <div class="main-content">
      <section class="filter-section" aria-labelledby="heritage-filters">
        <h2 id="heritage-filters" class="section-title">名录筛选</h2>
        <el-form :inline="true" class="filter-form" @submit.prevent="applySearch(searchKeyword)">
          <el-form-item label="关键词" class="keyword-field">
            <el-input v-model="searchKeyword" placeholder="搜索项目、传承人或地区" />
          </el-form-item>
          <el-form-item label="级别">
            <el-select v-model="filter.level" placeholder="选择级别">
              <el-option label="全部级别" value="" />
              <el-option label="国家级" value="国家级" />
              <el-option label="省级" value="省级" />
              <el-option label="市级" value="市级" />
            </el-select>
          </el-form-item>
          <el-form-item label="类别">
            <el-select v-model="filter.category" placeholder="选择类别">
              <el-option label="全部类别" value="" />
              <el-option v-for="category in categories" :key="category" :label="category" :value="category" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" native-type="submit">筛选</el-button>
            <el-button @click="resetFilter">重置</el-button>
          </el-form-item>
        </el-form>
        <div class="search-shortcuts" aria-label="热门搜索">
          <button v-for="tag in hotTags" :key="tag" type="button" @click="applySearch(tag)">{{ tag }}</button>
        </div>
      </section>

      <section class="projects-section" aria-labelledby="heritage-projects">
        <div class="section-header">
          <h2 id="heritage-projects" class="section-title">非遗项目名录</h2>
          <p v-if="!loading" class="result-count" role="status">{{ filteredHeritages.length }} 个项目</p>
        </div>
        <p v-if="loadError && !loading" class="catalog-notice" role="status">
          在线资料暂不可用，当前展示本地条目。
          <button type="button" @click="fetchHeritages">重新加载</button>
        </p>
        <CulturePageState
          :loading="loading"
          :empty="!filteredHeritages.length"
          :filtered="Boolean(filter.level || filter.category || appliedKeyword)"
          unpublished="暂无非遗项目"
          @reset="resetFilter"
        />

        <div v-if="!loading && filteredHeritages.length" class="projects-grid">
          <article v-for="heritage in filteredHeritages" :key="heritage.id" class="project-card">
            <div v-if="heritage.imageUrl && !failedImages.has(heritage.imageUrl)" class="card-image">
              <img v-media-guard :src="heritage.imageUrl" :alt="heritage.name" loading="lazy" @error="failedImages.add(heritage.imageUrl)">
            </div>
            <div class="card-content">
              <p class="project-meta">{{ [heritage.level, heritage.category, heritage.region].filter(Boolean).join(' · ') }}</p>
              <h3 class="project-title">{{ heritage.name }}</h3>
              <p v-if="heritage.brief" class="project-description">{{ heritage.brief }}</p>
              <button type="button" class="detail-link" :aria-label="`查看${heritage.name}详情`" @click="showDetail(heritage)">
                查看详情
              </button>
            </div>
          </article>
        </div>
      </section>
    </div>

    <el-dialog
      v-model="showDetailDialog"
      :title="selectedHeritage?.name || '非遗详情'"
      width="min(800px, calc(100vw - 32px))"
      destroy-on-close
    >
      <article v-if="selectedHeritage" class="detail-content">
        <img v-media-guard loading="lazy"
          v-if="selectedHeritage.imageUrl && !failedImages.has(selectedHeritage.imageUrl)"
          class="detail-image"
          :src="selectedHeritage.imageUrl"
          :alt="selectedHeritage.name"
          @error="failedImages.add(selectedHeritage.imageUrl)"
        >
        <p class="project-meta">
          {{ [selectedHeritage.level, selectedHeritage.category, selectedHeritage.region, selectedHeritage.year].filter(Boolean).join(' · ') }}
        </p>
        <template v-if="selectedHeritage.description">
          <h3>项目简介</h3>
          <p>{{ selectedHeritage.description }}</p>
        </template>
        <template v-if="selectedHeritage.history">
          <h3>历史沿革</h3>
          <p>{{ selectedHeritage.history }}</p>
        </template>
        <template v-if="selectedHeritage.features.length">
          <h3>主要特色</h3>
          <ul>
            <li v-for="(feature, index) in selectedHeritage.features" :key="index">{{ feature }}</li>
          </ul>
        </template>
        <template v-if="selectedHeritage.heirs.length">
          <h3>代表性传承人</h3>
          <ul>
            <li v-for="(heir, index) in selectedHeritage.heirs" :key="index">{{ heir }}</li>
          </ul>
        </template>
        <template v-if="selectedHeritage.protection">
          <h3>保护现状</h3>
          <p>{{ selectedHeritage.protection }}</p>
        </template>
      </article>
    </el-dialog>
  </main>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElButton, ElDialog, ElForm, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import 'element-plus/es/components/button/style/css'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/form/style/css'
import 'element-plus/es/components/input/style/css'
import 'element-plus/es/components/select/style/css'
import CultureChapterHeader from '@/components/CultureChapterHeader.vue'
import CulturePageState from '@/components/CulturePageState.vue'
import { heritageApi } from '@/utils/api/heritage'

const filter = ref({ level: '', category: '' })
const searchKeyword = ref('')
const appliedKeyword = ref('')
const heritages = ref([])
const loading = ref(true)
const loadError = ref(false)
const failedImages = ref(new Set())
const showDetailDialog = ref(false)
const selectedHeritage = ref(null)

const categories = [
  '传统技艺', '传统戏剧', '传统音乐', '传统美术', '传统曲艺',
  '民间文学', '传统舞蹈', '传统体育', '传统医药',
]
const hotTags = ['苏州园林', '昆曲', '苏绣', '云锦', '紫砂']
const levelLabels = { 1: '国家级', 2: '省级', 3: '市级' }

const defaultHeritages = [
  {
    id: 1,
    name: '昆曲',
    level: '国家级',
    category: '传统戏剧',
    region: '苏州昆山',
    year: '2001年',
    brief: '昆曲是中国最古老的剧种之一，被称为"百戏之祖"，2001年被联合国教科文组织列为"人类口述和非物质遗产代表作"',
    description: '昆曲，原名"昆山腔"或简称"昆腔"，是中国最古老的剧种之一，也是中国传统文化艺术中的珍品，被称为"百戏之祖"。昆曲起源于14世纪中国的苏州昆山，后经魏良辅等人的改良而走向全国，自明代中叶以来独领中国剧坛近300年。',
    history: '昆曲起源于元末明初的苏州昆山一带，最初是一种民间小调。明代嘉靖年间，魏良辅对昆山腔进行了改革，吸收了海盐腔、弋阳腔等南曲诸腔的优点，形成了新的昆山腔。清代乾隆年间，昆曲达到鼎盛，但随后逐渐衰落。2001年，昆曲被联合国教科文组织列为"人类口述和非物质遗产代表作"。',
    features: [
      '唱腔优美，委婉细腻',
      '表演程式化，注重手势、眼神等细节',
      '音乐伴奏以笛子为主，配以笙、琵琶等乐器',
      '剧本文学性强，多取材于古典文学名著',
      '服装、道具精美，注重传统美学'
    ],
    heirs: [
      '俞振飞（国家级传承人）',
      '张继青（国家级传承人）',
      '王芳（国家级传承人）',
      '石小梅（国家级传承人）'
    ],
    protection: '近年来，国家和地方政府采取了一系列措施保护昆曲，包括建立昆曲传习所、培养年轻演员、整理传统剧目、举办昆曲艺术节等。同时，昆曲也在不断创新，融合现代元素，吸引更多年轻人的关注和喜爱。',
    imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Kunqu%20opera%20traditional%20Chinese%20performance&image_size=portrait_4_3'
  },
  {
    id: 2,
    name: '古琴艺术',
    level: '国家级',
    category: '传统音乐',
    region: '苏州',
    year: '2003年',
    brief: '古琴是中国最古老的弹拨乐器之一，苏州古琴艺术历史悠久，风格独特',
    description: '古琴是中国最古老的弹拨乐器之一，有着3000多年的历史，被视为中国传统文化的象征。苏州古琴艺术历史悠久，风格独特，是中国古琴艺术的重要流派之一。',
    history: '苏州古琴艺术的历史可以追溯到春秋时期，当时的吴国就有古琴演奏的记载。唐代，苏州古琴艺术达到兴盛。明清时期，苏州成为全国古琴艺术的中心之一，出现了许多著名的琴人和琴谱。近现代以来，苏州古琴艺术不断传承和发展，涌现出一批优秀的琴人。',
    features: [
      '音色深沉、悠远、清越',
      '演奏技法丰富，包括散、按、泛三种基本音色',
      '曲目丰富，包括《高山流水》《广陵散》等经典曲目',
      '注重意境和韵味，追求"天人合一"的境界',
      '与诗词、书法、绘画等艺术形式密切相关'
    ],
    heirs: [
      '吴兆基（国家级传承人）',
      '龚一（国家级传承人）',
      '戴晓莲（国家级传承人）'
    ],
    protection: '近年来，国家和地方政府采取了一系列措施保护古琴艺术，包括建立古琴传习所、培养年轻琴人、整理传统琴谱、举办古琴艺术节等。同时，古琴艺术也在不断创新，融合现代元素，吸引更多年轻人的关注和喜爱。',
    imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Guqin%20traditional%20Chinese%20musical%20instrument%20performance&image_size=portrait_4_3'
  },
  {
    id: 3,
    name: '苏绣',
    level: '国家级',
    category: '传统美术',
    region: '苏州',
    year: '2006年',
    brief: '苏绣是中国四大名绣之一，以精细、雅洁著称，具有图案秀丽、构思巧妙等特点',
    description: '苏绣是苏州地区刺绣产品的总称，为中国四大名绣之一，国家级非物质文化遗产。苏绣起源于苏州吴县一带，历史悠久，最早可追溯到春秋时期。苏绣以精细、雅洁著称，具有图案秀丽、构思巧妙、绣工细致、针法活泼、色彩清雅的独特风格。',
    history: '苏绣的历史悠久，早在春秋时期就有记载。三国时期，苏绣已发展到较高水平。唐宋时期，苏绣成为宫廷贡品。明清时期，苏绣达到鼎盛，形成了独特的艺术风格。近现代以来，苏绣不断创新，融合现代元素，焕发出新的生命力。',
    features: [
      '针法多样，包括平针、套针、抢针、乱针等',
      '色彩清雅，注重明暗层次',
      '图案秀丽，构思巧妙',
      '绣工细致，表现力强',
      '题材广泛，包括人物、山水、花鸟等'
    ],
    heirs: [
      '沈寿（近代苏绣大师）',
      '顾文霞（国家级传承人）',
      '姚建萍（国家级传承人）',
      '张美芳（国家级传承人）'
    ],
    protection: '近年来，国家和地方政府采取了一系列措施保护苏绣，包括建立苏绣传习所、培养年轻绣工、整理传统针法、举办苏绣艺术节等。同时，苏绣也在不断创新，融合现代元素，开发出更多符合现代审美需求的产品。',
    imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Suzhou%20embroidery%20traditional%20Chinese%20art%20work&image_size=portrait_4_3'
  },
  {
    id: 4,
    name: '宜兴紫砂陶制作技艺',
    level: '国家级',
    category: '传统技艺',
    region: '宜兴',
    year: '2006年',
    brief: '宜兴紫砂陶制作技艺是中国特有的手工制造陶土工艺品技艺，以其独特的泥质、造型和功能闻名于世',
    description: '宜兴紫砂陶制作技艺是中国特有的手工制造陶土工艺品技艺，产于江苏宜兴，国家级非物质文化遗产。宜兴紫砂陶以其独特的泥质、造型和功能闻名于世，是中国陶瓷艺术的瑰宝。',
    history: '宜兴紫砂陶的历史可以追溯到宋代，明代中期开始兴盛，清代达到鼎盛。紫砂陶最初主要用于煮茶，后来逐渐发展成为观赏和收藏的艺术品。近现代以来，宜兴紫砂陶不断创新，融合现代设计元素，成为中国陶瓷艺术的重要代表。',
    features: [
      '泥质独特，透气性好',
      '造型多样，工艺精湛',
      '功能实用，适合泡茶',
      '色泽温润，越用越亮',
      '收藏价值高，具有投资潜力'
    ],
    heirs: [
      '顾景舟（现代紫砂大师）',
      '蒋蓉（国家级传承人）',
      '徐汉棠（国家级传承人）',
      '汪寅仙（国家级传承人）'
    ],
    protection: '近年来，国家和地方政府采取了一系列措施保护宜兴紫砂陶制作技艺，包括建立紫砂陶传习所、培养年轻艺人、整理传统技艺、举办紫砂陶艺术节等。同时，紫砂陶制作技艺也在不断创新，融合现代设计元素，开发出更多符合现代审美需求的产品。',
    imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Yixing%20purple%20clay%20teapot%20traditional%20Chinese%20craft&image_size=portrait_4_3'
  },
  {
    id: 5,
    name: '南京云锦木机妆花手工织造技艺',
    level: '国家级',
    category: '传统技艺',
    region: '南京',
    year: '2006年',
    brief: '南京云锦是中国传统丝织工艺的珍品，木机妆花手工织造技艺是其核心技艺',
    description: '南京云锦是中国传统丝织工艺的珍品，产于江苏南京，国家级非物质文化遗产。南京云锦木机妆花手工织造技艺是云锦生产的核心技艺，以其复杂的工艺和精美的产品著称于世。',
    history: '南京云锦的历史可以追溯到三国时期，东晋时期开始兴盛，元代成为宫廷贡品，明清时期达到鼎盛。云锦最初主要用于宫廷服饰，后来逐渐发展成为观赏和收藏的艺术品。近现代以来，南京云锦不断创新，融合现代设计元素，焕发出新的生命力。',
    features: [
      '工艺复杂，需要两人配合操作大花楼木织机',
      '妆花技艺独特，能够织出色彩丰富、图案精美的织物',
      '用料考究，使用真丝、金线、银线等贵重材料',
      '图案精美，包括龙纹、花卉等传统图案',
      '具有很高的艺术价值和历史价值'
    ],
    heirs: [
      '朱枫（国家级传承人）',
      '金文（国家级传承人）'
    ],
    protection: '近年来，国家和地方政府采取了一系列措施保护南京云锦木机妆花手工织造技艺，包括建立云锦传习所、培养年轻艺人、整理传统技艺、举办云锦艺术节等。同时，云锦技艺也在不断创新，融合现代设计元素，开发出更多符合现代审美需求的产品。',
    imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Nanjing%20Yunjin%20brocade%20traditional%20Chinese%20silk%20fabric&image_size=portrait_4_3'
  },
  {
    id: 6,
    name: '扬州玉雕',
    level: '国家级',
    category: '传统美术',
    region: '扬州',
    year: '2006年',
    brief: '扬州玉雕是中国传统玉雕工艺的重要流派，以其精湛的技艺和独特的风格著称',
    description: '扬州玉雕是中国传统玉雕工艺的重要流派，产于江苏扬州，国家级非物质文化遗产。扬州玉雕历史悠久，工艺精湛，以其独特的风格和丰富的品种著称于世。',
    history: '扬州玉雕的历史可以追溯到新石器时代，当时的扬州地区就有玉石加工的记载。汉代，扬州玉雕达到兴盛。唐代，扬州成为全国玉雕工艺的中心之一。明清时期，扬州玉雕达到鼎盛，出现了许多著名的玉雕艺人和作品。近现代以来，扬州玉雕不断传承和发展，涌现出一批优秀的玉雕艺人。',
    features: [
      '工艺精湛，制作考究',
      '题材广泛，包括人物、山水、花鸟等',
      '造型优美，线条流畅',
      '琢磨精细，立体感强',
      '具有很高的艺术价值和收藏价值'
    ],
    heirs: [
      '顾永骏（国家级传承人）',
      '江春源（国家级传承人）',
      '高毅进（国家级传承人）'
    ],
    protection: '近年来，国家和地方政府采取了一系列措施保护扬州玉雕工艺，包括建立玉雕传习所、培养年轻艺人、整理传统技艺、举办玉雕艺术节等。同时，扬州玉雕工艺也在不断创新，融合现代设计元素，开发出更多符合现代审美需求的产品。',
    imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Yangzhou%20jade%20carving%20traditional%20Chinese%20craft&image_size=portrait_4_3'
  }
]

const filteredHeritages = computed(() => {
  const { level, category } = filter.value
  const keyword = appliedKeyword.value.toLocaleLowerCase()

  return heritages.value.filter(item => {
    if (level && item.level !== level) return false
    if (category && !item.category.includes(category)) return false
    return !keyword || [item.name, item.region, ...item.heirs]
      .some(value => String(value).toLocaleLowerCase().includes(keyword))
  })
})

function applySearch(keyword) {
  searchKeyword.value = keyword.trim()
  appliedKeyword.value = searchKeyword.value
}

function resetFilter() {
  filter.value = { level: '', category: '' }
  applySearch('')
}

function showDetail(heritage) {
  selectedHeritage.value = heritage
  showDetailDialog.value = true
}

async function fetchHeritages() {
  loading.value = true
  loadError.value = false

  try {
    const response = await heritageApi.getList({ page: 1, size: 20 })
    const records = response.data?.records ?? response.data
    loadError.value = response.code !== 200 || !Array.isArray(records)
    heritages.value = loadError.value || !records.length ? defaultHeritages : records.map(item => ({
      id: item.id,
      name: item.name,
      level: levelLabels[item.level] || String(item.level || '省级'),
      category: item.category || '传统技艺',
      region: item.city || '江苏',
      year: item.year || '',
      brief: item.description?.slice(0, 100) || '',
      description: item.description || item.content || '',
      history: item.history || '',
      features: Array.isArray(item.features) ? item.features : [],
      heirs: Array.isArray(item.heirs) ? item.heirs : [],
      protection: item.protection || '',
      imageUrl: item.coverImage || item.imageUrl || '',
    }))
  } catch {
    loadError.value = true
    heritages.value = defaultHeritages
  } finally {
    loading.value = false
  }
}

onMounted(fetchHeritages)
</script>

<style scoped src="../styles/culture-chapters.css"></style>

<style scoped>
.heritage-catalog .filter-form :deep(.el-input) {
  width: 230px;
  max-width: 100%;
}

.search-shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-top: 16px;
}

.search-shortcuts button,
.catalog-notice button,
.detail-link {
  padding: 4px 0;
  border: 0;
  background: none;
  color: var(--brand-red-dark);
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.search-shortcuts button,
.catalog-notice,
.project-meta,
.detail-link {
  font-size: 13px;
}

.heritage-catalog .section-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}

.heritage-catalog .section-header :is(h2, p) {
  margin: 0;
}

.catalog-notice {
  margin: 0 0 20px;
  color: var(--light-text);
}

.project-card {
  position: relative;
  min-width: 0;
}

.heritage-catalog .card-image img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.project-meta {
  margin: 0 0 10px;
  color: var(--light-text);
  line-height: 1.6;
}

.detail-link::after {
  position: absolute;
  inset: 0;
  content: '';
}

.heritage-catalog button:focus-visible,
.project-card:focus-within {
  outline: 2px solid var(--brand-red);
  outline-offset: 3px;
}

.detail-content {
  overflow-wrap: anywhere;
  line-height: 1.8;
}

.detail-content h3 {
  margin: 22px 0 6px;
  font: 400 20px/1.4 var(--brand-serif);
}

.detail-content p {
  white-space: pre-line;
}

.detail-image {
  display: block;
  width: 100%;
  max-height: 340px;
  margin-bottom: 18px;
  background: var(--brand-paper);
  object-fit: contain;
}

@media (max-width: 650px) {
  .heritage-catalog .filter-form :deep(.el-input) {
    width: 100%;
  }
}
</style>
