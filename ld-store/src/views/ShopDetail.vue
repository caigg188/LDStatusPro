<template>
  <div class="shop-detail-page">
    <div class="page-container">
      <!-- 返回按钮 -->
      <div class="back-nav">
        <button class="back-link" @click="goBack">
          <span class="back-icon">←</span>
          <span>返回</span>
        </button>
      </div>
      
      <!-- 加载状态 -->
      <div v-if="loading" class="loading-state">
        <div class="skeleton-card">
          <div class="skeleton-image"></div>
          <div class="skeleton-content">
            <div class="skeleton-line w-70"></div>
            <div class="skeleton-line w-40"></div>
            <div class="skeleton-line w-90"></div>
          </div>
        </div>
      </div>
      
      <!-- 错误状态 -->
      <div v-else-if="error" class="error-state">
        <div class="error-icon">😕</div>
        <h3>{{ error }}</h3>
        <button class="btn btn-primary" @click="goBack">返回</button>
      </div>
      
      <!-- 小店详情 -->
      <div v-else-if="shop" class="shop-detail">
        <!-- 小店图片 -->
        <div class="shop-image-wrapper">
          <img 
            v-if="shop.imageUrl"
            :src="shop.imageUrl"
            :alt="shop.name"
            class="shop-image"
            @error="handleImageError"
          />
          <div v-else class="shop-image-placeholder">
            <span>🏪</span>
          </div>
          
          <!-- 置顶标记 -->
          <div v-if="shop.isPinned" class="pinned-badge">
            <span>📌 置顶推荐</span>
          </div>
        </div>
        
        <!-- 小店信息 -->
        <div class="shop-info-card">
          <h1 class="shop-name">{{ shop.name }}</h1>
          
          <!-- 店主信息 -->
          <div class="owner-section">
            <a 
              :href="shop.ownerLinuxdoLink"
              target="_blank" 
              rel="noopener noreferrer"
              class="owner-link"
            >
              <AvatarImage
                :candidates="ownerAvatarCandidates"
                :seed="ownerAvatarSeed"
                :size="96"
                :alt="shop.ownerUsername"
                class="owner-avatar"
              />
              <div class="owner-info">
                <span class="owner-name">{{ shop.ownerUsername }}</span>
                <span class="owner-desc">店主 · 点击查看主页</span>
              </div>
              <span class="external-icon">↗</span>
            </a>
          </div>
          
          <!-- 标签 -->
          <div class="tags-section" v-if="parsedTags.length > 0">
            <span 
              v-for="tag in parsedTags" 
              :key="tag"
              class="shop-tag"
              :class="getTagClass(tag)"
            >
              {{ tag }}
            </span>
          </div>
          
          <!-- 统计信息 -->
          <div class="stats-section">
            <div class="stat-item">
              <span class="stat-icon">👀</span>
              <span class="stat-value">{{ shop.viewCount || 0 }}</span>
              <span class="stat-label">浏览</span>
            </div>
          </div>
          
          <!-- 小店介绍 -->
          <div class="description-section" v-if="shop.description">
            <h3 class="section-title">📖 小店介绍</h3>
            <p class="shop-description">{{ shop.description }}</p>
          </div>
          
          <!-- 前往按钮 -->
          <div class="action-section">
            <a 
              :href="shop.shopUrl"
              target="_blank" 
              rel="noopener noreferrer"
              class="btn btn-primary btn-large"
            >
              🚀 立即前往
            </a>
            <p class="action-hint">点击将跳转到小店外部链接</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AvatarImage from '@/components/common/AvatarImage.vue'
import { fetchShopDetailRequest } from '@/services/shop/shopService'
import { buildAvatarCandidates } from '@/utils/avatar'

const route = useRoute()
const router = useRouter()

const shop = ref(null)
const loading = ref(true)
const error = ref('')

// 解析标签
const parsedTags = computed(() => {
  if (!shop.value?.tags) return []
  if (Array.isArray(shop.value.tags)) return shop.value.tags
  try {
    return JSON.parse(shop.value.tags)
  } catch {
    return []
  }
})

// 店主头像 URL
const ownerAvatarSeed = computed(() =>
  shop.value?.ownerUsername || shop.value?.ownerUserId || shop.value?.name || 'shop'
)

const ownerAvatarCandidates = computed(() => {
  if (!shop.value) return []
  return buildAvatarCandidates(shop.value.ownerAvatarTemplate, 96)
})

// 标签样式类
const getTagClass = (tag) => {
  const tagClassMap = {
    '订阅': 'tag-subscription',
    '服务': 'tag-service',
    '小鸡': 'tag-vps',
    'AI': 'tag-ai',
    '娱乐': 'tag-entertainment',
    '公益站': 'tag-charity'
  }
  return tagClassMap[tag] || 'tag-default'
}

// 处理图片加载错误
const handleImageError = (e) => {
  e.target.style.display = 'none'
}

// 返回上一页
function goBack() {
  if (window.history.length > 1) {
    router.back()
  } else if (route.query.from) {
    router.push(String(route.query.from))
  } else {
    router.push({ name: 'Home', query: { section: 'stores' } })
  }
}

// 加载小店详情
async function loadShopDetail() {
  const shopId = route.params.id
  if (!shopId) {
    error.value = '小店ID无效'
    loading.value = false
    return
  }
  
  try {
    const result = await fetchShopDetailRequest(shopId)
    if (result.success && result.data) {
      shop.value = result.data
      if (String(route.params.id) !== String(shop.value.id)) await router.replace({ ...route, params: { ...route.params, id: shop.value.id } })
    } else {
      error.value = result.error?.message || '小店不存在或已下架'
    }
  } catch (e) {
    error.value = '加载失败，请稍后重试'
    console.error('Load shop detail failed:', e)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadShopDetail()
})
</script>

<style scoped>
.page-container { padding-bottom: var(--page-end); }

.shop-detail-page {
  min-height: 100vh;
}

.page-container {
  max-width: 800px;
}

/* 返回导航 */
.back-nav {
  margin-bottom: 16px;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 14px;
  padding: 8px 12px;
  border-radius: 10px;
  transition: color var(--motion-duration-fast) var(--motion-ease-standard), background-color var(--motion-duration-fast) var(--motion-ease-standard), border-color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard), opacity var(--motion-duration-fast) var(--motion-ease-standard), transform var(--motion-duration-fast) var(--motion-ease-standard);
  background: transparent;
  border: none;
  cursor: pointer;
  min-height: var(--touch-target);
}

.back-link:hover {
  background: var(--bg-card);
  color: var(--text-primary);
}

.back-icon {
  font-size: 16px;
}

/* 加载状态 */
.loading-state,
.error-state {
  padding: 60px 20px;
  text-align: center;
}

.skeleton-card {
  background: var(--bg-card);
  border-radius: 20px;
  overflow: hidden;
  max-width: 600px;
  margin: 0 auto;
}

.skeleton-image {
  width: 100%;
  padding-top: 56.25%;
  background: var(--skeleton-gradient);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}

.skeleton-content {
  padding: 24px;
}

.skeleton-line {
  height: 20px;
  background: var(--skeleton-gradient);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: 4px;
  margin-bottom: 12px;
}

.skeleton-line.w-70 { width: 70%; }
.skeleton-line.w-40 { width: 40%; }
.skeleton-line.w-90 { width: 90%; }

@keyframes shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

.error-state {
  color: var(--text-secondary);
}

.error-icon {
  font-size: 64px;
  margin-bottom: 16px;
}

.error-state h3 {
  margin-bottom: 20px;
  color: var(--text-primary);
}

/* 小店详情 */
.shop-detail {
  background: var(--bg-card);
  border-radius: 20px;
  overflow: hidden;
  box-shadow: var(--shadow-md);
  border: 1px solid var(--border-light);
}

/* 小店图片 */
.shop-image-wrapper {
  position: relative;
  width: 100%;
  padding-top: 50%;
  background: var(--bg-secondary);
}

.shop-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.shop-image-placeholder {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 80px;
  background: var(--bg-secondary);
}

.pinned-badge {
  position: absolute;
  top: 16px;
  right: 16px;
  background: var(--glass-bg-heavy);
  border-radius: 12px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 500;
  color: var(--color-primary);
  box-shadow: var(--shadow-sm);
}

/* 小店信息卡片 */
.shop-info-card {
  padding: var(--detail-pad);
}

.shop-name {
  font-size: var(--text-display);
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 var(--space-4);
  line-height: 1.3;
}

/* 店主信息 */
.owner-section {
  margin-bottom: var(--space-4);
}

.owner-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: var(--space-3) var(--space-4);
  background: var(--bg-secondary);
  border-radius: 14px;
  text-decoration: none;
  transition: color var(--motion-duration-fast) var(--motion-ease-standard), background-color var(--motion-duration-fast) var(--motion-ease-standard), border-color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard), opacity var(--motion-duration-fast) var(--motion-ease-standard), transform var(--motion-duration-fast) var(--motion-ease-standard);
}

.owner-link:hover {
  background: var(--bg-tertiary);
}

.owner-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid var(--bg-card);
  box-shadow: var(--shadow-sm);
}

.owner-info {
  flex: 1;
}

.owner-name {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.owner-desc {
  display: block;
  font-size: 12px;
  color: var(--text-tertiary);
  margin-top: var(--space-1);
}

.external-icon {
  font-size: 18px;
  color: var(--color-primary);
}

/* 标签 */
.tags-section {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.shop-tag {
  display: inline-flex;
  align-items: center;
  padding: 6px 14px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 20px;
  background: var(--bg-secondary);
  color: var(--text-secondary);
}

.shop-tag.tag-subscription {
  background: var(--color-success-bg);
  color: var(--color-success);
}

.shop-tag.tag-service {
  background: var(--color-info-bg);
  color: var(--color-info);
}

.shop-tag.tag-vps {
  background: var(--color-warning-bg);
  color: var(--color-warning);
}

.shop-tag.tag-ai {
  background: var(--palette-rgba-147-51-234-0p15);
  color: var(--palette-hex-a855f7);
}

.shop-tag.tag-entertainment {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}

.shop-tag.tag-charity {
  background: var(--palette-rgba-219-39-119-0p15);
  color: var(--palette-hex-ec4899);
}

/* 统计信息 */
.stats-section {
  display: flex;
  gap: 24px;
  padding: 16px 0;
  border-top: 1px solid var(--border-light);
  border-bottom: 1px solid var(--border-light);
  margin-bottom: 20px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.stat-icon {
  font-size: 16px;
}

.stat-value {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.stat-label {
  font-size: 13px;
  color: var(--text-tertiary);
}

/* 小店介绍 */
.description-section {
  margin-bottom: 24px;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0 0 12px;
}

.shop-description {
  font-size: 14px;
  color: var(--text-secondary);
  line-height: 1.7;
  margin: 0;
  white-space: pre-wrap;
}

/* 前往按钮 */
.action-section {
  text-align: center;
  padding-top: 8px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: color var(--motion-duration-fast) var(--motion-ease-standard), background-color var(--motion-duration-fast) var(--motion-ease-standard), border-color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard), opacity var(--motion-duration-fast) var(--motion-ease-standard), transform var(--motion-duration-fast) var(--motion-ease-standard);
  border: none;
}

.btn-primary {
  background: linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-hover) 100%);
  color: var(--palette-hex-ffffff);
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-primary);
}

.btn-large {
  padding: 16px 40px;
  font-size: 16px;
  border-radius: 14px;
}

.action-hint {
  font-size: 12px;
  color: var(--text-tertiary);
  margin-top: 12px;
}

/* 移动端适配 */
@media (max-width: 639px) {
  .shop-info-card {
    padding: var(--space-4);
  }
  
  .owner-link {
    padding: var(--space-3) var(--space-4);
  }
  
  .owner-avatar {
    width: 42px;
    height: 42px;
  }
  
  .shop-image-placeholder {
    font-size: 60px;
  }
  
  .btn-large {
    width: 100%;
    padding: 14px 24px;
  }
}
</style>
