<template>
  <div class="not-found-page">
    <div class="content">
      <div class="icon">🔍</div>
      <h1 class="title">页面未找到</h1>
      <p class="message">您访问的页面不存在或已被移除</p>
      
      <div class="actions">
        <router-link to="/" class="home-btn">
          返回首页
        </router-link>
        <button class="back-btn" @click="goBack">
          ← 返回
        </button>
      </div>
      
      <div class="suggestions">
        <p class="suggestions-title">您可以尝试：</p>
        <ul class="suggestions-list">
          <li>检查网址是否正确</li>
          <li>返回首页浏览物品</li>
          <li>使用搜索查找物品</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()

function goBack() {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.push('/')
  }
}
</script>

<style scoped>
.not-found-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--section-gap) var(--page-gutter) var(--page-end);
}

.content {
  text-align: center;
  max-width: 400px;
}

.icon {
  font-size: 80px;
  margin-bottom: 24px;
  animation: float 3s ease-in-out infinite;
}

@keyframes float {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-10px);
  }
}

.title {
  font-size: var(--text-display);
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 var(--space-2);
}

.message {
  font-size: 16px;
  color: var(--text-tertiary);
  margin: 0 0 var(--space-4);
}

.actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-bottom: var(--space-6);
  flex-wrap: wrap;
}

.home-btn {
  padding: var(--space-3) var(--space-4);
  background: linear-gradient(135deg, var(--palette-hex-a5b4a3) 0%, var(--palette-hex-95a493) 100%);
  color: var(--palette-hex-ffffff);
  border-radius: 12px;
  text-decoration: none;
  font-size: 15px;
  font-weight: 500;
  transition: color var(--motion-duration-fast) var(--motion-ease-standard), background-color var(--motion-duration-fast) var(--motion-ease-standard), border-color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard), opacity var(--motion-duration-fast) var(--motion-ease-standard), transform var(--motion-duration-fast) var(--motion-ease-standard);
  min-height: var(--touch-target);
}

.home-btn:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-primary);
}

.back-btn {
  padding: var(--space-3) var(--space-4);
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
  cursor: pointer;
  transition: color var(--motion-duration-fast) var(--motion-ease-standard), background-color var(--motion-duration-fast) var(--motion-ease-standard), border-color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard), opacity var(--motion-duration-fast) var(--motion-ease-standard), transform var(--motion-duration-fast) var(--motion-ease-standard);
  min-height: var(--touch-target);
}

.back-btn:hover {
  background: var(--bg-secondary);
  border-color: var(--border-hover);
}

.suggestions {
  padding: var(--section-gap);
  background: var(--bg-card);
  border-radius: 16px;
  box-shadow: var(--shadow-sm);
}

.suggestions-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  margin: 0 0 12px;
}

.suggestions-list {
  margin: 0;
  padding: 0 0 0 20px;
  text-align: left;
  color: var(--text-tertiary);
  font-size: 14px;
  line-height: 2;
}
</style>
