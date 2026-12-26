<template>
  <section id="home-panel-buy" class="section-content buy-flow" role="tabpanel" aria-labelledby="home-tab-buy" tabindex="0">
    <div class="market-hero b-row spread">
      <div><h1>求购广场</h1><p>没找到想要的服务？发个求购，让能帮忙的人来找你。</p></div>
      <BuyArt class="illustration"/>
      <div class="b-row">
        <router-link class="b-btn mine" to="/user/buy-requests"><ClipboardList :size="16"/>我的求购</router-link>
        <router-link class="b-btn primary" to="/buy-requests/new"><Plus :size="16"/>发布求购</router-link>
      </div>
    </div>
    <form class="tools" role="search" @submit.prevent="loadRequests()">
      <div class="lookup"><button aria-label="搜索求购"><Search :size="19"/></button><input type="search" v-model="keyword" aria-label="搜索求购标题或内容" placeholder="搜索求购标题、关键词…" maxlength="100" @search="loadRequests()"></div>
      <button v-for="[id,text,icon] in shortcuts" :key="id" type="button" class="b-btn" :aria-pressed="quick.includes(id)" @click="toggle(id)"><component :is="icon" :size="16"/>{{ text }}</button>
      <select v-model="sort" aria-label="排序方式" @change="loadRequests()">
        <option value="latest">最新发布</option><option value="batch">随机推荐</option><option value="budget">预算从高到低</option><option value="deadline">最早截止</option>
      </select>
    </form>
    <div class="categories" aria-label="服务分类">
      <button v-for="name in ['全部',...categories]" :key="name" :aria-pressed="category===name" @click="chooseCategory(name)">{{ name }}</button>
      <span class="b-muted">可接单 {{ pagination.total }} 条</span>
      <button v-if="pagination.total>1" type="button" :disabled="loading" @click="refreshBatch">换一批</button>
    </div>
    <div v-if="error" role="alert" class="b-empty">{{ error }} <button class="b-btn" @click="loadRequests()">重试</button></div>
    <div v-else-if="!items.length" class="b-empty" role="status">{{ loading ? '正在加载求购…' : '暂无符合条件的求购' }}
      <button v-if="!loading" class="b-btn" @click="reset">清除筛选</button>
    </div>
    <div v-else class="cards" :aria-busy="loading">
      <article v-for="item in items" :key="item.id" class="market-item buy-card">
        <router-link :to="`/buy-request/${item.id}`" class="buy-card-link" :aria-label="`查看求购：${item.title}`">
          <BuyArt :category="item.category||'其他'" class="stamp"/>
          <div class="meta"><b>{{ item.category }}</b><small>{{ formatRelativeTime(item.createdAt) }}</small></div>
          <h3 class="buy-card-title">{{ item.title }}</h3><p>{{ item.details }}</p>
          <strong class="b-price">{{ item.budgetPrice }} <small>LDC</small></strong>
          <span class="quotes"><span>{{ item.category }} · </span>{{ item.quoteCount ? item.quoteCount+' 份报价' : '暂无报价' }}<span> · {{ remaining(item.deadline,now) }}</span></span>
          <footer><Clock3 :size="14"/>{{ remaining(item.deadline,now) }}<ArrowUpRight :size="15"/></footer>
        </router-link>
        <button class="save" :aria-pressed="saved.includes(String(item.id))" :aria-label="'收藏 '+item.title" @click="bookmark(String(item.id))"><Bookmark :size="17"/></button>
      </article>
    </div>
    <div class="b-pager" v-if="pagination.totalPages>1">
      <button class="b-btn" :disabled="loading||pagination.page<=1" @click="loadRequests(pagination.page-1)">上一页</button>
      {{ pagination.page }} / {{ pagination.totalPages }}
      <button class="b-btn" :disabled="loading||pagination.page>=pagination.totalPages" @click="loadRequests(pagination.page+1)">下一页</button>
    </div>
  </section>
</template>
<script setup>
import {ref,onActivated,onDeactivated,onMounted,onUnmounted} from 'vue'
import {Bookmark,ClipboardList,Plus,Search,Timer,MessageCircle,Clock3,ArrowUpRight} from '@lucide/vue'
import {formatRelativeTime} from '@/utils/format'
import {fetchMarketplaceBuyRequests} from '@/services/homeMarketplaceService'
import BuyArt from '@/components/buy/BuyArt.vue'
import {categories,remaining} from '@/components/buy/presentation'
import '@/components/buy/buy.css'
defineOptions({name:'BuyRequestMarketplace'})
const items=ref([]),pagination=ref({page:1,total:0,totalPages:0}),keyword=ref(''),category=ref('全部'),sort=ref('latest')
const loading=ref(false),error=ref(''),quick=ref([]),saved=ref([]),now=ref(Date.now())
const shortcuts=[['soon','即将截止',Timer],['empty','暂无报价',MessageCircle],['saved','已收藏',Bookmark]]
const key='ld-store:buy-bookmarks'
try {const list=JSON.parse(localStorage.getItem(key)||'[]'); if(Array.isArray(list)) saved.value=list.slice(0,100).map(String)} catch { /* private browsing */ }
function bookmark(id){
  saved.value=saved.value.includes(id)?saved.value.filter(v=>v!==id):[id,...saved.value].slice(0,100)
  try{localStorage.setItem(key,JSON.stringify(saved.value))}catch{ /* memory only */ }
  if(quick.value.includes('saved')) loadRequests()
}
function toggle(id){quick.value=quick.value.includes(id)?quick.value.filter(v=>v!==id):[...quick.value,id];loadRequests()}
function reset(){keyword.value='';quick.value=[];category.value='全部';loadRequests()}
let sortSeed = crypto.randomUUID()
function refreshBatch(){
  sortSeed = crypto.randomUUID()
  sort.value = 'batch'
  loadRequests(1)
}
let controller,timer,last=0
function chooseCategory(name) {
  category.value = name
  loadRequests()
}
async function loadRequests(page=1){
  controller?.abort()
  const current=controller=new AbortController()
  loading.value=true;error.value=''
  try{
    const result=await fetchMarketplaceBuyRequests({page,pageSize:20,search:keyword.value,category:category.value==='全部'?'':category.value,
      sort:sort.value,sortSeed,quick:quick.value.join(','),saved:quick.value.includes('saved')?saved.value.join(','):'',signal:current.signal})
    if(current.signal.aborted)return
    if(!result.success)throw new Error(result.error||'暂时无法加载求购')
    items.value=result.data.requests
    pagination.value={...result.data.pagination,page}
    last=Date.now()
  }catch(e){if(!current.signal.aborted)error.value=e.message}
  finally{if(controller===current)loading.value=false}
}
function start(){
  if(!loading.value && Date.now()-last>30000)loadRequests(pagination.value.page)
  timer??=setInterval(()=>{now.value=Date.now()},60000)
}
function stop(){controller?.abort();loading.value=false;clearInterval(timer);timer=null}
onMounted(start)
onActivated(start)
onDeactivated(stop)
onUnmounted(stop)
</script>
<style scoped>
.market-hero{position:relative;isolation:isolate;background:color-mix(in srgb,var(--paper),var(--action-primary) 15%);border:1px solid var(--line);min-height:136px;border-radius:18px;padding:24px 32px}
.market-hero p{margin-top:8px;color:var(--muted)}
.market-hero .illustration{width:265px;position:absolute;right:26%;z-index:-1}
.tools{display:grid;grid-template-columns:1fr repeat(3,auto) 150px;gap:12px;margin:24px 0 14px}
.lookup{position:relative;min-width:0}.lookup input{width:100%;padding-left:46px;height:100%}
.lookup button,.categories button,.save{background:transparent;border:0;color:var(--muted);cursor:pointer;display:grid;place-items:center}
.lookup button{position:absolute;height:100%;width:44px}
.categories{display:flex;align-items:center;overflow:auto;scrollbar-width:none;gap:4px;margin-bottom:16px;white-space:nowrap}
.categories button{padding:0 15px;min-height:38px;font-size:14px;font-weight:600;border-radius:22px}
.categories button[aria-pressed=true]{background:var(--accent);color:var(--action-primary-text)}
.categories span,footer svg:last-child{margin-left:auto}
.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.market-item{position:relative;min-width:0;background:var(--paper);border:1px solid var(--line);border-radius:16px;transition:transform .16s ease}
.market-item:hover{transform:translateY(-2px);border-color:var(--muted)}
.buy-card-link{display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:0 10px;text-decoration:none;color:inherit;height:100%;padding:20px;grid-template-rows:44px auto 1fr auto auto;border-radius:inherit}
.buy-card-link:focus-visible{outline:2px solid var(--accent)}
.stamp{width:44px;height:44px}
.meta{display:grid;font-size:13px}
.meta small,.quotes,footer{font-size:12px;color:var(--muted)}
.market-item h3,.market-item p{grid-column:1/-1;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;-webkit-line-clamp:2}
.market-item h3{margin:16px 0 5px}
.market-item p{align-self:start;color:var(--muted);min-height:46px;margin-bottom:20px}
.market-item .b-price{grid-column:1/3}
.quotes{text-align:right}.quotes span{display:none}
footer{grid-column:1/-1;display:flex;gap:6px;align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}
.save{position:absolute;top:14px;right:8px;width:44px;height:44px}.save[aria-pressed=true] svg{fill:currentColor}
@media(max-width:1023px){.cards{grid-template-columns:repeat(3,minmax(0,1fr))}.market-hero .illustration{display:none}.tools{gap:5px;grid-template-columns:1fr repeat(3,auto) 130px}}
@media(max-width:767px){
  .market-hero{background:none;padding:0;border:none;min-height:44px}
  .market-hero p,.mine svg,.meta,.market-item p,footer,.categories span{display:none}
  .market-hero .mine{border:none;padding:6px;background:none}
  .tools{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0 6px}
  .lookup{grid-column:1/3}.tools select{grid-column:3;grid-row:1;font-size:12px;padding:5px}
  .tools .b-btn{font-size:12px;padding:6px;gap:4px}
  .categories{margin-bottom:10px;gap:0}.categories button{padding:0 11px;font-size:13px;min-height:44px}
  .categories button[aria-pressed=true]{background:none;color:var(--ink);text-decoration:underline;text-underline-offset:10px;text-decoration-thickness:2px}
  .cards{display:block;border-radius:14px;overflow:hidden;border:1px solid var(--line)}
  .market-item{border:none;border-radius:0}.market-item+.market-item{border-top:1px solid var(--line)}
  .market-item:hover{transform:none}
  .buy-card-link{grid-template-columns:30px minmax(0,1fr) auto;gap:4px 8px;padding:14px 12px;min-height:78px;grid-template-rows:auto auto}
  .stamp,.market-item .b-price{grid-row:1/3}.stamp{width:30px;height:30px}
  .market-item .b-price{grid-column:3;font-size:16px}.b-price small{font-size:10px}
  .market-item h3{grid-column:2;margin:0;font-size:14px;line-height:1.45}
  .quotes{grid-column:2;text-align:left;font-size:11px}.quotes span{display:inline}
  .save{display:none}
}
@media (prefers-reduced-motion: reduce) {
  .market-item { transition: none; }
  .market-item:hover { transform: none; }
}
</style>
