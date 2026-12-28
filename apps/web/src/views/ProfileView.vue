<template>
  <main class="profile-page">
    <div class="profile-container">
      <header class="identity-header">
        <button class="identity-avatar" type="button" aria-label="编辑头像和资料" @click="openEditProfile">
          <el-avatar :src="avatar" :size="80">{{ nickname.slice(0, 1) || '我' }}</el-avatar>
        </button>

        <div class="identity-copy">
          <p class="username">@{{ username || '—' }}</p>
          <h1>{{ nickname || '文化同好' }}<span>的文化小集</span></h1>
          <p class="bio">{{ signature || '从一份喜欢开始，慢慢收集自己的江苏。' }}</p>
          <div class="identity-shortcuts">
            <router-link to="/works" class="shortcut-pill shortcut-pill--primary">发布新作品 ↗</router-link>
            <router-link v-if="userId" :to="`/creators/${userId}`" class="shortcut-pill">查看我的对外主页 ↗</router-link>
            <button v-if="userId" type="button" class="shortcut-pill" @click="copyCreatorLink">复制主页链接</button>
          </div>
        </div>

        <div class="identity-actions">
          <button type="button" class="outline-button" @click="openEditProfile">编辑资料 <span>↗</span></button>
          <el-dropdown trigger="click" @command="handleAccountCommand">
            <button type="button" class="account-button" aria-label="账户设置">•••</button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="edit">个人资料与联系方式</el-dropdown-item>
                <el-dropdown-item command="password">修改密码</el-dropdown-item>
                <el-dropdown-item command="recovery">设置恢复码</el-dropdown-item>
                <el-dropdown-item v-if="canManageNews" command="editorial">管理后台</el-dropdown-item>
                <el-dropdown-item command="logout" :disabled="loggingOut">{{ loggingOut ? '正在退出…' : '退出登录' }}</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>

        <div v-if="profileError" class="identity-error" role="status">
          个人资料暂未同步 <button type="button" class="text-link" @click="loadProfile">重试</button>
        </div>
      </header>

      <section class="metrics-bar" aria-label="个人数据概览">
        <a href="#my-exhibition" class="metric-cell" @click="jumpWorksFilter('public')">
          <span class="metric-label">公开作品</span>
          <strong class="metric-value">{{ worksLoading ? '…' : worksReady ? publicWorksCount : '—' }}</strong>
        </a>
        <a href="#my-exhibition" class="metric-cell" @click="jumpWorksFilter('private')">
          <span class="metric-label">私密草稿</span>
          <strong class="metric-value">{{ worksLoading ? '…' : worksReady ? privateWorksCount : '—' }}</strong>
        </a>
        <div class="metric-cell">
          <span class="metric-label">作品累计获赞</span>
          <strong class="metric-value">{{ worksLoading ? '…' : worksReady ? totalLikes : '—' }}</strong>
        </div>
        <a href="#my-collections" class="metric-cell">
          <span class="metric-label">灵感收藏</span>
          <strong class="metric-value">{{ collectionLoading ? '…' : collectionReady ? collections.length : '—' }}</strong>
        </a>
        <a href="#my-ai-history" class="metric-cell">
          <span class="metric-label">AI 画室创作</span>
          <strong class="metric-value">{{ aiHistoryLoading ? '…' : aiHistoryReady ? aiHistoryTotal : '—' }}</strong>
        </a>
      </section>

      <RouterLink class="passport-strip" to="/passport">
        <div class="passport-head">
          <div class="passport-title-row">
            <strong>江苏文化护照</strong>
            <span class="passport-rank">{{ passport.rank }}</span>
          </div>
          <p class="passport-meta">
            已点亮 <b>{{ passport.stampedCount }}</b> / {{ passport.totalCities }} 城　·　已读 <b>{{ passport.totalReads }}</b> / {{ passport.totalItems }} 篇
          </p>
          <div class="passport-progress" role="progressbar" :aria-valuenow="passport.stampedCount" :aria-valuemin="0" :aria-valuemax="passport.totalCities" aria-label="十三城集章进度">
            <span class="passport-progress__fill" :style="{ width: passportProgressPct + '%' }"></span>
          </div>
        </div>
        <div class="passport-seals" aria-label="已点亮城市印章预览">
          <template v-if="stampedCities.length">
            <span
              v-for="city in stampedCities.slice(0, 6)"
              :key="city.cityId"
              class="mini-seal"
              :style="{ borderColor: city.color, color: city.color }"
              :title="`${city.name} · ${city.motto}`"
            >{{ city.name }}</span>
            <span v-if="stampedCities.length > 6" class="mini-seal mini-seal--more">+{{ stampedCities.length - 6 }}</span>
          </template>
          <span v-else class="passport-hint">探索十三城风物，点亮首枚城市印章</span>
        </div>
        <b class="passport-link">打开护照 ↗</b>
      </RouterLink>

      <!-- AI Studio Recent Creations -->
      <section id="my-ai-history" class="ai-section" aria-labelledby="ai-history-title" :aria-busy="aiHistoryLoading">
        <header class="section-heading section-heading--serif">
          <div class="heading-inline">
            <h2 id="ai-history-title">AI 画室最近创作</h2>
            <span v-if="aiHistoryReady" class="heading-count">{{ aiHistoryTotal }} 幅云端画稿</span>
          </div>
          <div class="section-side">
            <router-link to="/works?mode=ai" class="text-link">从画室发布 ↗</router-link>
            <router-link to="/design" class="text-link">进入画室创作 ↗</router-link>
          </div>
        </header>

        <div v-if="aiHistoryLoading" class="loading-shelf" role="status"><i></i><p>正在读取 AI 画室云端画稿…</p></div>
        <div v-else-if="aiHistoryError" class="error-note" role="status">
          画室历史暂未加载成功。<button type="button" class="text-link" @click="loadAiHistory">重新加载 ↗</button>
        </div>
        <div v-else-if="recentAiDrafts.length" class="ai-grid">
          <article v-for="draft in recentAiDrafts" :key="draft.id" class="ai-card">
            <button type="button" class="ai-thumb" :aria-label="`查看大图：${draft.title}`" @click="selectedAiDraft = draft">
              <img v-media-guard loading="lazy" v-if="draft.image && !brokenImages[draft.image]" :src="draft.image" :alt="draft.title" @error="brokenImages[draft.image] = true" />
              <span v-else class="image-placeholder">画稿预览暂不可用</span>
            </button>
            <div class="ai-body">
              <div class="ai-meta-row">
                <span class="ui-source-tag ui-source-tag--ai">AI 生成</span>
                <span v-if="draft.dateLabel" class="ai-date">{{ draft.dateLabel }}</span>
              </div>
              <p class="ai-prompt">{{ draft.prompt || '未填写创作提示词' }}</p>
              <div class="ai-actions">
                <button type="button" class="ai-action-btn" @click="selectedAiDraft = draft">查看大图</button>
                <router-link :to="{ path: '/works', query: { fromGeneration: String(draft.id) } }" class="ai-action-btn ai-action-btn--accent">发布为作品 ↗</router-link>
                <router-link :to="{ path: '/design', query: { prompt: draft.prompt, item: draft.atlasItemId || undefined } }" class="ai-action-btn">继续创作</router-link>
              </div>
            </div>
          </article>
        </div>
        <div v-else class="ai-empty">
          <div class="ai-empty__copy">
            <h3>{{ aiHistoryLocal ? '本地模式画稿保留在画室中' : '还没有云端 AI 画稿' }}</h3>
            <p>从江苏十三城纹样与风物挑一个灵感起点，在画室生成后即可一键发布到社区图库。</p>
          </div>
          <div class="ai-starters">
            <router-link
              v-for="starter in AI_QUICK_PROMPTS"
              :key="starter.item"
              :to="{ path: '/design', query: { prompt: starter.prompt, city: starter.city, item: starter.item } }"
              class="starter-chip"
            >
              <span>{{ starter.label }}</span>
              <small>去画室 ↗</small>
            </router-link>
          </div>
        </div>
      </section>

      <!-- My Works -->
      <section id="my-exhibition" class="exhibition" aria-labelledby="works-title" :aria-busy="worksLoading">
        <header class="section-heading">
          <div><h2 id="works-title">我的作品<span class="title-dot">。</span></h2></div>
          <div class="section-side">
            <router-link to="/works" class="text-link">发布与管理作品 ↗</router-link>
          </div>
        </header>

        <div v-if="works.length && !worksLoading" class="works-toolbar">
          <nav class="filter-tabs" aria-label="作品状态筛选">
            <button
              v-for="tab in workFilterTabs"
              :key="tab.id"
              type="button"
              :aria-pressed="workFilter === tab.id"
              @click="setWorkFilter(tab.id)"
            >
              {{ tab.label }}<span>{{ tab.count }}</span>
            </button>
          </nav>
          <div class="sort-tabs" role="group" aria-label="作品排序">
            <button type="button" :aria-pressed="workSort === 'latest'" @click="workSort = 'latest'">最新创建</button>
            <button type="button" :aria-pressed="workSort === 'likes'" @click="workSort = 'likes'">获赞最多</button>
          </div>
        </div>

        <div v-if="worksLoading" class="loading-shelf" role="status"><i></i><p>正在加载你的作品…</p></div>
        <div v-else-if="worksError" class="error-note" role="status">
          作品暂未加载成功。<button type="button" class="text-link" @click="loadWorks">重新加载作品 ↗</button>
        </div>
        <template v-else-if="works.length">
          <div v-if="!filteredWorks.length" class="filter-empty">
            <p>当前筛选条件下暂无作品。</p>
            <button type="button" class="text-link" @click="setWorkFilter('all')">查看全部作品</button>
          </div>
          <template v-else>
            <div class="exhibit-grid" :class="'exhibit-count-' + featuredWorks.length">
              <button v-for="(item, index) in featuredWorks" :key="item.key" type="button" class="exhibit-card" @click="selectedItem = item">
                <div class="exhibit-image">
                  <img v-media-guard loading="lazy" v-if="item.image && !brokenImages[item.image]" :src="item.image" :alt="item.title" @error="brokenImages[item.image] = true" />
                  <span v-else class="image-placeholder">暂未提供影像</span>
                </div>
                <div class="exhibit-caption">
                  <span class="exhibit-number">{{ String(index + 1).padStart(2, '0') }}</span>
                  <div class="exhibit-meta">
                    <div class="exhibit-badges">
                      <span class="vis-badge" :class="item.isPublic ? 'vis-badge--public' : 'vis-badge--private'">{{ item.visibility || '作品' }}</span>
                      <span v-if="item.aiGenerated" class="ui-source-tag ui-source-tag--ai">AI 生成</span>
                      <span v-if="item.workCategory" class="cat-badge">{{ item.workCategory }}</span>
                    </div>
                    <h3>{{ item.title }}</h3>
                    <p v-if="index === 0 && item.description" class="exhibit-description">{{ item.description }}</p>
                    <div v-if="item.tags.length" class="card-tags">
                      <span v-for="tag in item.tags.slice(0, 3)" :key="tag" class="mini-tag">#{{ tag }}</span>
                    </div>
                    <p class="exhibit-sub">{{ item.dateLabel || '我的创作' }} · 赞 {{ item.likes }}</p>
                  </div>
                  <span class="open-mark" aria-hidden="true">↗</span>
                </div>
              </button>
            </div>

            <div class="exhibition-foot">
              <span>{{ workSort === 'likes' ? '按获赞数排序' : '按创建时间倒序排列' }} · 共 {{ filteredWorks.length }} 件</span>
              <button v-if="filteredWorks.length > 3" type="button" class="text-link" :aria-expanded="showAllWorks" @click="showAllWorks = !showAllWorks">
                {{ showAllWorks ? '收起其余作品 −' : `查看其余 ${filteredWorks.length - 3} 件作品 +` }}
              </button>
              <span v-else>{{ filteredWorks.length }} 件创作，慢慢积累。</span>
            </div>

            <div v-if="showAllWorks && filteredWorks.length > 3" class="work-list">
              <button v-for="item in filteredWorks.slice(3)" :key="item.key" type="button" @click="selectedItem = item">
                <span class="work-list__title">
                  {{ item.title }}
                  <span v-if="item.workCategory" class="cat-badge">{{ item.workCategory }}</span>
                  <span v-if="item.aiGenerated" class="ui-source-tag ui-source-tag--ai">AI 生成</span>
                </span>
                <span v-if="item.tags.length" class="work-list__tags">
                  <span v-for="tag in item.tags.slice(0, 3)" :key="tag" class="mini-tag">#{{ tag }}</span>
                </span>
                <small>{{ item.visibility }} · 赞 {{ item.likes }} · {{ item.dateLabel || '我的创作' }}</small>
                <span>↗</span>
              </button>
            </div>
          </template>
        </template>
        <div v-else class="first-work">
          <div>
            <h3>这一页，留给你的表达</h3>
            <p>把喜欢的纹样、色彩与风物，变成一件属于自己的创作。</p>
            <BrandButton class="state-button" @click="router.push('/design')">开始创作</BrandButton>
            <router-link to="/works" class="upload-link">已有作品？上传到这里 ↗</router-link>
          </div>
        </div>
      </section>

      <!-- Collections + Reading Footprint + Studio Note -->
      <div class="collection-layout">
        <div class="collection-column">
          <section id="my-collections" class="collection-section" aria-labelledby="collections-title" :aria-busy="collectionLoading">
            <header class="section-heading">
              <div><h2 id="collections-title">我的灵感收藏</h2></div>
              <router-link to="/culture" class="text-link">发现更多 ↗</router-link>
            </header>
            <nav v-if="collections.length" class="collection-filters" aria-label="收藏类别">
              <button v-for="filter in collectionFilters" :key="filter.id" type="button" :aria-pressed="collectionFilter === filter.id" @click="setCollectionFilter(filter.id)">
                {{ filter.label }}<span>{{ filter.count }}</span>
              </button>
            </nav>
            <div v-if="collectionLoading" class="loading-shelf" role="status"><i></i><p>正在整理你的收藏…</p></div>
            <div v-else-if="collectionError" class="error-note" role="status">
              收藏暂未加载成功，已有内容会为你保留。<button type="button" class="text-link" @click="loadCollections">重新加载收藏 ↗</button>
            </div>
            <div v-if="collections.length && !collectionLoading" class="collection-grid">
              <button v-for="item in visibleCollections" :key="item.key" type="button" class="collection-card" @click="selectedItem = item">
                <div class="collection-image">
                  <img v-media-guard v-if="item.image && !brokenImages[item.image]" :src="item.image" :alt="item.title" loading="lazy" @error="brokenImages[item.image] = true" />
                  <span v-else class="image-placeholder">暂未提供影像</span>
                </div>
                <div>
                  <p class="card-category">{{ item.category }}</p>
                  <h3>{{ item.title }}</h3>
                  <p class="card-description">{{ item.description || '留住这一份喜欢，下次再来细读。' }}</p>
                  <span class="card-read">查看收藏 ↗</span>
                </div>
              </button>
            </div>
            <div v-else-if="!collectionLoading && !collectionError" class="collection-empty">
              <div>
                <h3>遇见喜欢的，就留在这里</h3>
                <p>收藏一门手艺、一幅作品，给下一次创作积攒灵感。</p>
                <router-link to="/culture" class="text-link">去发现第一份灵感 ↗</router-link>
              </div>
            </div>
            <button v-if="filteredCollections.length > 6" type="button" class="more-collections" :aria-expanded="showAllCollections" @click="showAllCollections = !showAllCollections">
              {{ showAllCollections ? '收起收藏 −' : `展开全部 ${filteredCollections.length} 则收藏 +` }}
            </button>
          </section>

          <section id="my-reading-footprint" class="footprint-section" aria-labelledby="footprint-title">
            <header class="section-heading section-heading--serif section-heading--compact">
              <div class="heading-inline">
                <h2 id="footprint-title">最近细读的江苏风物</h2>
                <span class="heading-count">{{ recentReadEntries.length ? `近期 ${recentReadEntries.length} 条` : '本地与护照同步' }}</span>
              </div>
              <router-link to="/passport" class="text-link">查看全部足迹 ↗</router-link>
            </header>

            <ul v-if="recentReadEntries.length" class="footprint-list">
              <li v-for="entry in recentReadEntries" :key="entry.id" class="footprint-row">
                <router-link :to="{ path: '/', query: { atlas: '1', city: entry.cityId, item: entry.id } }" class="footprint-main">
                  <span class="footprint-city">{{ entry.cityName }}</span>
                  <span class="footprint-title">{{ entry.title }}</span>
                  <span class="footprint-cat">{{ entry.category }}</span>
                  <small v-if="entry.dateLabel">{{ entry.dateLabel }}</small>
                  <span class="footprint-arrow" aria-hidden="true">↗</span>
                </router-link>
                <router-link :to="{ path: '/culture', query: { city: entry.cityName } }" class="footprint-guide">城市志</router-link>
              </li>
            </ul>
            <div v-else class="footprint-empty">
              <span>暂未记录细读足迹，从十三城文化图鉴或风物志开始阅读，将自动归档到这里。</span>
              <div class="footprint-empty__links">
                <router-link to="/" class="text-link">打开文化图鉴 ↗</router-link>
                <router-link to="/culture" class="text-link">走进江苏 ↗</router-link>
              </div>
            </div>
          </section>
        </div>

        <aside class="studio-note" aria-labelledby="studio-title">
          <h2 id="studio-title"><span>灵感未完</span><span>待你续写</span></h2>
          <p>看见喜欢的，不妨试着<br />做一点自己的。</p>
          <BrandButton class="studio-button" @click="router.push('/design')">开始创作</BrandButton>
          <router-link to="/works">上传或管理作品 <span>↗</span></router-link>
          <router-link v-if="userId" :to="`/creators/${userId}`">预览对外创作者主页 <span>↗</span></router-link>
          <div class="studio-foot">
            <span>账户安全</span>
            <button type="button" class="text-link" @click="openPasswordDialog">修改密码</button>
          </div>
        </aside>
      </div>
    </div>

    <!-- Edit Profile Dialog -->
    <el-dialog
      v-model="showEditProfile"
      title="编辑个人资料"
      width="min(560px, calc(100vw - 32px))"
      :close-on-click-modal="false"
      class="profile-edit-dialog"
      @closed="resetForm"
      :close-on-press-escape="!saving"
      :show-close="!saving"
    >
      <div class="edit-profile-content">
        <el-form
          ref="profileFormRef"
          :model="profileForm"
          :disabled="saving"
          :rules="profileRules"
          label-position="top"
          class="profile-form"
        >
          <div class="avatar-upload-section">
            <div class="avatar-preview" role="button" tabindex="0" aria-label="更换头像" @keydown.enter="triggerAvatarUpload" @click="triggerAvatarUpload">
              <el-avatar :src="profileForm.avatar" :size="100" class="preview-avatar" />
              <div class="avatar-upload-overlay">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M23 19C23 19.5304 22.7893 20.0391 22.4142 20.4142C22.0391 20.7893 21.5304 21 21 21H3C2.46957 21 1.96086 20.7893 1.58579 20.4142C1.21071 20.0391 1 19.5304 1 19V8C1 7.46957 1.21071 6.96086 1.58579 6.58579C1.96086 6.21429 2.46957 6 3 6H7L9 3H15L17 6H21C21.5304 6 22.0391 6.21429 22.4142 6.58579C22.7893 6.96086 23 7.46957 23 8V19Z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </div>
            </div>
            <input ref="avatarInputRef" type="file" accept="image/jpeg,image/png" hidden @change="handleAvatarChange" />
            <div class="avatar-upload-tips">
              <button type="button" class="text-link" @click="triggerAvatarUpload">更换头像</button>
              <p>支持 JPG、PNG 格式，大小不超过 2MB</p>
            </div>
          </div>

          <el-form-item label="姓名" prop="nickname">
            <el-input v-model="profileForm.nickname" placeholder="请输入您的姓名" maxlength="20" show-word-limit />
          </el-form-item>

          <el-form-item label="联系方式" prop="phone">
            <el-input v-model="profileForm.phone" placeholder="请输入您的手机号码" maxlength="11" />
          </el-form-item>

          <el-form-item label="邮箱地址" prop="email">
            <el-input v-model="profileForm.email" placeholder="请输入您的邮箱地址" />
          </el-form-item>

          <el-form-item label="个人简介" prop="bio">
            <el-input v-model="profileForm.bio" type="textarea" placeholder="介绍一下自己吧..." :rows="4" maxlength="200" show-word-limit />
          </el-form-item>
        </el-form>
      </div>

      <template #footer>
        <div class="dialog-footer">
          <el-button class="cancel-btn" :disabled="saving" @click="handleCancel">取消</el-button>
          <BrandButton class="save-btn" :loading="saving" @click="handleSave">{{ saving ? '保存中' : '保存修改' }}</BrandButton>
        </div>
      </template>
    </el-dialog>

    <!-- Change Password Security Dialog -->
    <el-dialog
      v-model="showPasswordDialog"
      title="修改登录密码"
      width="min(480px, calc(100vw - 32px))"
      :close-on-click-modal="false"
      :close-on-press-escape="!passwordSaving"
      :show-close="!passwordSaving"
      @closed="resetPasswordForm"
    >
      <p v-if="passwordError" class="dialog-inline-error" role="alert">{{ passwordError }}</p>
      <el-form
        ref="passwordFormRef"
        :model="passwordForm"
        :rules="passwordRules"
        :disabled="passwordSaving"
        label-position="top"
        class="profile-form"
      >
        <el-form-item label="当前密码" prop="oldPassword">
          <el-input v-model="passwordForm.oldPassword" type="password" show-password autocomplete="current-password" placeholder="请输入当前登录密码" />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="passwordForm.newPassword" type="password" show-password autocomplete="new-password" placeholder="6 至 72 个字符" />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirmPassword">
          <el-input v-model="passwordForm.confirmPassword" type="password" show-password autocomplete="new-password" placeholder="请再次输入新密码" />
        </el-form-item>
      </el-form>
      <p class="security-tip">
        修改成功后需使用新密码重新登录。建议同时 <router-link to="/profile/recovery" class="text-link" @click="showPasswordDialog = false">设置账号恢复码 ↗</router-link> 以备找回。
      </p>
      <template #footer>
        <div class="dialog-footer">
          <el-button :disabled="passwordSaving" @click="showPasswordDialog = false">取消</el-button>
          <BrandButton class="save-btn" :loading="passwordSaving" @click="submitPasswordChange">
            {{ passwordSaving ? '修改中…' : '确认修改' }}
          </BrandButton>
        </div>
      </template>
    </el-dialog>

    <!-- Work / Collection Detail Modal -->
    <el-dialog
      :model-value="!!selectedItem"
      @update:model-value="selectedItem = null"
      :title="selectedItem?.title"
      width="min(780px, calc(100vw - 32px))"
      class="profile-read-dialog"
      destroy-on-close
    >
      <article v-if="selectedItem" class="detail-article">
        <img
          v-media-guard
          loading="lazy"
          v-if="selectedItem.image && !brokenImages[selectedItem.image]"
          :src="selectedItem.image"
          :alt="selectedItem.title"
          @error="brokenImages[selectedItem.image] = true"
        />

        <div class="detail-meta-strip">
          <span v-if="selectedItem.source === 'work'" class="vis-badge" :class="selectedItem.isPublic ? 'vis-badge--public' : 'vis-badge--private'">
            {{ selectedItem.isPublic ? '公开作品' : '仅自己可见' }}
          </span>
          <span v-if="selectedItem.aiGenerated" class="ui-source-tag ui-source-tag--ai">AI 生成</span>
          <span v-if="selectedItem.workCategory || selectedItem.category" class="cat-badge">{{ selectedItem.workCategory || selectedItem.category }}</span>
          <span v-if="selectedItem.culturalElement" class="cat-badge">{{ selectedItem.culturalElement }}</span>
          <span v-if="selectedItem.style" class="cat-badge">{{ selectedItem.style }}</span>
          <span v-if="selectedItem.dateLabel" class="detail-date">{{ selectedItem.dateLabel }}</span>
          <span v-if="selectedItem.source === 'work'" class="detail-date">赞 {{ selectedItem.likes }}</span>
        </div>

        <p class="detail-body-text">{{ selectedItem.content || '这份内容暂未提供文字介绍。' }}</p>

        <div v-if="selectedItem.tags?.length" class="detail-tags">
          <span v-for="tag in selectedItem.tags" :key="tag" class="mini-tag">#{{ tag }}</span>
        </div>

        <div v-if="selectedItem.source === 'work'" class="detail-action-bar">
          <button
            type="button"
            class="ui-btn-secondary"
            :disabled="togglingVisibility"
            @click="toggleSelectedWorkVisibility"
          >
            {{ togglingVisibility ? '更新中…' : selectedItem.isPublic ? '设为仅自己可见' : '公开发布到图库' }}
          </button>
          <button type="button" class="ui-btn-secondary" @click="goEditWork(selectedItem.rawId)">前往作品页编辑 ↗</button>
          <button type="button" class="ui-btn-secondary" @click="copyWorkLink(selectedItem)">复制作品链接</button>
        </div>

        <div v-else class="detail-action-bar">
          <button type="button" class="ui-btn-secondary" @click="openCollectionOrigin(selectedItem)">前往原页面细读 ↗</button>
          <button
            type="button"
            class="ui-btn-danger"
            :disabled="removingCollection"
            @click="removeSelectedCollection"
          >
            {{ removingCollection ? '正在取消…' : '取消收藏' }}
          </button>
        </div>
      </article>
    </el-dialog>

    <!-- AI Draft Large Preview Modal -->
    <el-dialog
      :model-value="!!selectedAiDraft"
      @update:model-value="selectedAiDraft = null"
      title="AI 画室云端画稿"
      width="min(780px, calc(100vw - 32px))"
      class="profile-read-dialog"
      destroy-on-close
    >
      <article v-if="selectedAiDraft" class="detail-article">
        <img
          v-media-guard
          loading="lazy"
          v-if="selectedAiDraft.image && !brokenImages[selectedAiDraft.image]"
          :src="selectedAiDraft.image"
          :alt="selectedAiDraft.title"
          @error="brokenImages[selectedAiDraft.image] = true"
        />
        <div class="detail-meta-strip">
          <span class="ui-source-tag ui-source-tag--ai">AI 生成</span>
          <span v-if="selectedAiDraft.dateLabel" class="detail-date">{{ selectedAiDraft.dateLabel }}</span>
        </div>
        <p class="detail-body-text">{{ selectedAiDraft.prompt || '未记录提示词。' }}</p>
        <div class="detail-action-bar">
          <BrandButton @click="publishFromAiDraft(selectedAiDraft)">发布作品</BrandButton>
          <button type="button" class="ui-btn-secondary" @click="continueAiDraft(selectedAiDraft)">进入画室继续创作 ↗</button>
        </div>
      </article>
    </el-dialog>
  </main>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  ElAvatar, ElButton, ElDialog, ElDropdown, ElDropdownItem, ElDropdownMenu,
  ElForm, ElFormItem, ElInput, ElMessage,
} from 'element-plus'
import 'element-plus/es/components/avatar/style/css'
import 'element-plus/es/components/button/style/css'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/dropdown/style/css'
import 'element-plus/es/components/form/style/css'
import 'element-plus/es/components/input/style/css'
import 'element-plus/es/components/message/style/css'
import BrandButton from '@/components/BrandButton.vue'
import { cities as atlasCities } from '@/data/atlas/content'
import {
  AI_QUICK_PROMPTS,
  copyTextToClipboard,
  formatWorkDate,
  isAiGeneratedWork,
  isWorkPublic,
  normalizeWorkTags,
  workCategoryLabel,
  workTimestamp,
} from '@/data/workOptions'
import { usePassport } from '@/utils/usePassport'
import { aiApi, authApi, collectionApi, removeToken, userWorkApi } from '@/utils/api'

const { summary: passport, marks: passportMarks } = usePassport()
const router = useRouter()

const userId = ref(null)
const username = ref('')
const nickname = ref('')
const avatar = ref('')
const signature = ref('')
const canManageNews = ref(false)

const showEditProfile = ref(false)
const profileFormRef = ref(null)
const avatarInputRef = ref(null)
const saving = ref(false)
const loggingOut = ref(false)
const profileForm = reactive({ avatar: '', nickname: '', phone: '', email: '', bio: '' })
const originalForm = reactive({ ...profileForm })

const showPasswordDialog = ref(false)
const passwordFormRef = ref(null)
const passwordSaving = ref(false)
const passwordError = ref('')
const passwordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })

const collections = ref([])
const works = ref([])
const aiHistory = ref([])
const aiHistoryTotal = ref(0)
const aiHistoryLocal = ref(false)

const selectedItem = ref(null)
const selectedAiDraft = ref(null)
const togglingVisibility = ref(false)
const removingCollection = ref(false)
const brokenImages = ref({})

const collectionReady = ref(false)
const worksReady = ref(false)
const aiHistoryReady = ref(false)
const collectionLoading = ref(true)
const worksLoading = ref(true)
const aiHistoryLoading = ref(true)
const collectionError = ref(false)
const worksError = ref(false)
const aiHistoryError = ref(false)
const profileError = ref(false)

const workFilter = ref('all')
const workSort = ref('latest')
const showAllWorks = ref(false)
const collectionFilter = ref('all')
const showAllCollections = ref(false)

const categoryNames = { heritage: '非遗技艺', art: '传统艺术', news: '文化资讯', work: '影像作品' }

const atlasEntryIndex = new Map()
for (const city of atlasCities) {
  for (const item of city.items) {
    atlasEntryIndex.set(item.id, {
      id: item.id,
      title: item.title,
      category: item.category,
      cityId: city.id,
      cityName: city.name,
    })
  }
}

const publicWorksCount = computed(() => works.value.filter((item) => item.isPublic).length)
const privateWorksCount = computed(() => works.value.filter((item) => !item.isPublic).length)
const aiWorksCount = computed(() => works.value.filter((item) => item.aiGenerated).length)
const totalLikes = computed(() => works.value.reduce((sum, item) => sum + (Number(item.likes) || 0), 0))

const passportProgressPct = computed(() => {
  const total = Number(passport.value?.totalCities) || 13
  const count = Number(passport.value?.stampedCount) || 0
  return Math.min(100, Math.round((count / total) * 100))
})
const stampedCities = computed(() => (passport.value?.cityCards || []).filter((city) => city.stamped))

const recentAiDrafts = computed(() => aiHistory.value.slice(0, 6))

const recentReadEntries = computed(() => {
  const map = passportMarks.value || {}
  const list = []
  for (const [key, timestamp] of Object.entries(map)) {
    if (!key.startsWith('read:')) continue
    const itemId = key.slice(5)
    const meta = atlasEntryIndex.get(itemId)
    if (!meta) continue
    list.push({
      ...meta,
      readAt: Number(timestamp) || 0,
      dateLabel: formatWorkDate(Number(timestamp)),
    })
  }
  return list.sort((a, b) => b.readAt - a.readAt).slice(0, 8)
})

const workFilterTabs = computed(() => [
  { id: 'all', label: '全部', count: works.value.length },
  { id: 'public', label: '公开', count: publicWorksCount.value },
  { id: 'private', label: '仅自己可见', count: privateWorksCount.value },
  { id: 'ai', label: 'AI 生成', count: aiWorksCount.value },
])

const filteredWorks = computed(() => {
  const list = works.value.filter((item) => {
    if (workFilter.value === 'public') return item.isPublic
    if (workFilter.value === 'private') return !item.isPublic
    if (workFilter.value === 'ai') return item.aiGenerated
    return true
  })
  return [...list].sort((a, b) => {
    if (workSort.value === 'likes') return (b.likes - a.likes) || (b.createdTime - a.createdTime)
    return b.createdTime - a.createdTime
  })
})
const featuredWorks = computed(() => filteredWorks.value.slice(0, 3))

const collectionFilters = computed(() => [
  { id: 'all', label: '全部', count: collections.value.length },
  ...Object.entries(categoryNames)
    .map(([id, label]) => ({ id, label, count: collections.value.filter((item) => item.type === id).length }))
    .filter((item) => item.count),
])
const filteredCollections = computed(() => (
  collectionFilter.value === 'all'
    ? collections.value
    : collections.value.filter((item) => item.type === collectionFilter.value)
))
const visibleCollections = computed(() => (
  showAllCollections.value ? filteredCollections.value : filteredCollections.value.slice(0, 6)
))

function setWorkFilter(id) {
  workFilter.value = id
  showAllWorks.value = false
}

function jumpWorksFilter(id) {
  setWorkFilter(id)
}

function setCollectionFilter(id) {
  collectionFilter.value = id
  showAllCollections.value = false
}

function handleAccountCommand(command) {
  if (command === 'edit') openEditProfile()
  else if (command === 'password') openPasswordDialog()
  else if (command === 'recovery') router.push('/profile/recovery')
  else if (command === 'editorial') router.push('/admin')
  else if (command === 'logout') logout()
}

async function allPages(fetcher) {
  const items = []
  for (let pageNum = 1; ; pageNum++) {
    const result = await fetcher({ pageNum, pageSize: 100 })
    if (result.code !== 200 || !Array.isArray(result.data?.records)) throw new Error('load')
    items.push(...result.data.records)
    if (pageNum >= (Number(result.data.pages) || 1)) return items
  }
}

function present(item, type, source = 'collection') {
  const ts = workTimestamp(item)
  const isPublicFlag = isWorkPublic(item)
  return {
    key: `${source}-${type}-${item.id}`,
    rawId: item.id,
    source,
    type,
    title: item.name || item.title || '未命名',
    image: item.imageUrl || item.coverImage || '',
    category: categoryNames[type],
    workCategory: source === 'work' ? workCategoryLabel(item.category) : '',
    culturalElement: item.culturalElement || '',
    style: item.style || '',
    tags: normalizeWorkTags(item.tags),
    aiGenerated: source === 'work' ? isAiGeneratedWork(item) : false,
    description: item.description || item.summary || '',
    content: item.content || item.description || item.summary || '',
    likes: Number(item.likeCount) || 0,
    createdTime: ts,
    dateLabel: ts ? formatWorkDate(ts) : '',
    isPublic: source === 'work' ? isPublicFlag : true,
    visibility: source === 'work' ? (isPublicFlag ? '公开' : '仅自己可见') : '',
  }
}

async function loadCollections() {
  if (collectionLoading.value && collectionReady.value) return
  collectionLoading.value = true
  collectionError.value = false
  try {
    const sources = [
      ['heritage', collectionApi.getHeritageCollections],
      ['art', collectionApi.getArtCollections],
      ['news', collectionApi.getNewsCollections],
      ['work', collectionApi.getWorkCollections],
    ]
    const lists = await Promise.all(
      sources.map(async ([type, fetcher]) => (await allPages(fetcher)).map((item) => present(item, type, 'collection'))),
    )
    collections.value = lists.flat()
    collectionReady.value = true
  } catch {
    collectionError.value = true
  } finally {
    collectionLoading.value = false
  }
}

async function loadWorks() {
  worksLoading.value = true
  worksError.value = false
  try {
    works.value = (await allPages(userWorkApi.getMyWorks)).map((item) => present(item, 'work', 'work'))
    worksReady.value = true
  } catch {
    worksError.value = true
  } finally {
    worksLoading.value = false
  }
}

async function loadAiHistory() {
  aiHistoryLoading.value = true
  aiHistoryError.value = false
  try {
    const result = await aiApi.getDesignHistory({ pageNum: 1, pageSize: 12 })
    if (result.code !== 200) throw new Error(result.message || 'load')
    const data = result.data || {}
    aiHistoryLocal.value = Boolean(data.local)
    const records = Array.isArray(data.records) ? data.records : []
    const succeeded = records
      .filter((item) => item.status === 'succeeded' && (item.url || item.imageUrl))
      .map((item) => {
        const ts = workTimestamp(item)
        return {
          id: item.id,
          prompt: String(item.prompt || '').trim(),
          title: String(item.prompt || 'AI 云端画稿').trim().slice(0, 32),
          image: item.url || item.imageUrl || '',
          atlasItemId: item.atlasItemId || item.atlas_item_id || '',
          dateLabel: ts ? formatWorkDate(ts) : '',
        }
      })
    aiHistory.value = succeeded
    aiHistoryTotal.value = Math.max(succeeded.length, Number(data.total) || 0)
    aiHistoryReady.value = true
  } catch {
    aiHistoryError.value = true
  } finally {
    aiHistoryLoading.value = false
  }
}

async function loadProfile() {
  profileError.value = false
  const result = await authApi.getCurrentUser()
  if (result.code !== 200 || !result.data) {
    profileError.value = true
    return
  }
  const user = result.data
  userId.value = user.id ?? null
  canManageNews.value = ['admin', 'editor', 'reviewer'].includes(user.role)
  username.value = user.username || ''
  nickname.value = user.nickname || user.username || ''
  avatar.value = user.avatar || ''
  signature.value = user.bio || ''
  for (const key of ['nickname', 'avatar', 'phone', 'email', 'bio']) originalForm[key] = user[key] || ''
  originalForm.nickname = nickname.value
  syncLocal()
}

function syncLocal() {
  for (const [key, value] of Object.entries({
    username: username.value,
    nickname: nickname.value,
    avatar: avatar.value,
    phone: originalForm.phone,
    email: originalForm.email,
    bio: originalForm.bio,
  })) {
    localStorage.setItem(key, value || '')
  }
  window.dispatchEvent(new Event('storage'))
}

onMounted(() => {
  username.value = localStorage.getItem('username') || ''
  nickname.value = localStorage.getItem('nickname') || username.value
  avatar.value = localStorage.getItem('avatar') || ''
  signature.value = localStorage.getItem('bio') || localStorage.getItem('signature') || ''
  for (const key of Object.keys(originalForm)) originalForm[key] = localStorage.getItem(key) || ''
  loadProfile()
  loadCollections()
  loadWorks()
  loadAiHistory()
})

async function copyCreatorLink() {
  if (!userId.value) return
  const url = `${window.location.origin}/creators/${userId.value}`
  const ok = await copyTextToClipboard(url)
  if (ok) ElMessage.success('创作者主页链接已复制')
  else ElMessage.info(`请手动复制：${url}`)
}

async function copyWorkLink(item) {
  if (!item?.rawId) return
  if (!item.isPublic) {
    ElMessage.warning('该作品当前仅自己可见，请先设为公开再分享图库链接')
    return
  }
  const url = `${window.location.origin}/gallery?id=${item.rawId}`
  const ok = await copyTextToClipboard(url)
  if (ok) ElMessage.success('作品图库链接已复制')
  else ElMessage.info(`请手动复制：${url}`)
}

function goEditWork(id) {
  selectedItem.value = null
  router.push({ path: '/works', query: { edit: String(id) } })
}

async function toggleSelectedWorkVisibility() {
  const target = selectedItem.value
  if (!target || target.source !== 'work' || togglingVisibility.value) return
  const nextPublic = !target.isPublic
  togglingVisibility.value = true
  try {
    const result = await userWorkApi.update({ id: target.rawId, isPublic: nextPublic })
    if (result.code !== 200) {
      ElMessage.error(result.message || '可见性更新失败')
      return
    }
    const nextLabel = nextPublic ? '公开' : '仅自己可见'
    const record = works.value.find((item) => item.rawId === target.rawId)
    if (record) {
      record.isPublic = nextPublic
      record.visibility = nextLabel
    }
    selectedItem.value = { ...target, isPublic: nextPublic, visibility: nextLabel }
    ElMessage.success(nextPublic ? '已公开发布到社区图库' : '已设为仅自己可见')
  } catch {
    ElMessage.error('暂时无法更新可见性，请稍后重试')
  } finally {
    togglingVisibility.value = false
  }
}

function collectionOriginRoute(item) {
  const routes = {
    heritage: { path: '/feiyi', query: { id: String(item.rawId) } },
    art: { path: '/traditional-arts', query: { id: String(item.rawId) } },
    news: { path: '/news', query: { id: String(item.rawId) } },
    work: { path: '/gallery', query: { id: String(item.rawId) } },
  }
  return routes[item.type] || { path: '/culture' }
}

function openCollectionOrigin(item) {
  const routeTarget = collectionOriginRoute(item)
  selectedItem.value = null
  router.push(routeTarget)
}

async function removeSelectedCollection() {
  const target = selectedItem.value
  if (!target || target.source !== 'collection' || removingCollection.value) return
  removingCollection.value = true
  try {
    const result = await collectionApi.toggle({ targetType: target.type, targetId: target.rawId })
    if (result.code !== 200) {
      ElMessage.error(result.message || '取消收藏失败')
      return
    }
    collections.value = collections.value.filter((item) => item.key !== target.key)
    selectedItem.value = null
    ElMessage.success('已取消收藏')
  } catch {
    ElMessage.error('暂时无法取消收藏，请稍后重试')
  } finally {
    removingCollection.value = false
  }
}

function publishFromAiDraft(draft) {
  selectedAiDraft.value = null
  router.push({ path: '/works', query: { fromGeneration: String(draft.id) } })
}

function continueAiDraft(draft) {
  selectedAiDraft.value = null
  router.push({ path: '/design', query: { prompt: draft.prompt, item: draft.atlasItemId || undefined } })
}

function openEditProfile() {
  Object.assign(profileForm, originalForm, { nickname: nickname.value, avatar: avatar.value, bio: signature.value })
  showEditProfile.value = true
}

function resetForm() {
  Object.assign(profileForm, originalForm)
  profileFormRef.value?.clearValidate()
}

function handleCancel() {
  if (saving.value) return
  showEditProfile.value = false
}

function triggerAvatarUpload() {
  if (!saving.value) avatarInputRef.value?.click()
}

function handleAvatarChange(event) {
  const file = event.target.files?.[0]
  if (!file) return
  if (file.size > 2 * 1024 * 1024) {
    ElMessage.error('图片大小不能超过 2MB')
    return
  }
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    ElMessage.error('只支持 JPG、PNG 格式的图片')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    if (showEditProfile.value && !saving.value) profileForm.avatar = reader.result
  }
  reader.readAsDataURL(file)
}

async function handleSave() {
  if (saving.value) return
  try {
    await profileFormRef.value.validate()
  } catch {
    return
  }
  saving.value = true
  try {
    const result = await authApi.updateCurrentUser({
      ...profileForm,
      phone: profileForm.phone || null,
      email: profileForm.email || null,
      bio: profileForm.bio || null,
    })
    if (result.code !== 200) {
      ElMessage.error(result.message || '保存失败，请重试')
      return
    }
    Object.assign(originalForm, profileForm)
    nickname.value = profileForm.nickname
    avatar.value = profileForm.avatar
    signature.value = profileForm.bio
    syncLocal()
    showEditProfile.value = false
    ElMessage.success('个人资料已保存')
  } catch {
    ElMessage.error('暂时无法保存，请稍后重试')
  } finally {
    saving.value = false
  }
}

function openPasswordDialog() {
  passwordError.value = ''
  showPasswordDialog.value = true
}

function resetPasswordForm() {
  passwordForm.oldPassword = ''
  passwordForm.newPassword = ''
  passwordForm.confirmPassword = ''
  passwordError.value = ''
  passwordFormRef.value?.clearValidate()
}

async function submitPasswordChange() {
  if (passwordSaving.value) return
  passwordError.value = ''
  try {
    await passwordFormRef.value.validate()
  } catch {
    return
  }
  passwordSaving.value = true
  try {
    const result = await authApi.updatePassword(passwordForm.oldPassword, passwordForm.newPassword)
    if (result.code !== 200) {
      passwordError.value = result.message || '密码修改失败，请核对当前密码'
      return
    }
    showPasswordDialog.value = false
    ElMessage.success(result.message || '密码修改成功，请重新登录')
    clearLocalAuth()
    router.push({ path: '/login', query: { redirect: '/profile' } })
  } catch {
    passwordError.value = '网络异常，暂时无法修改密码'
  } finally {
    passwordSaving.value = false
  }
}

function clearLocalAuth() {
  removeToken()
  for (const key of ['isLogin', 'username', 'nickname', 'avatar', 'savedUser', 'phone', 'email', 'bio', 'signature']) {
    localStorage.removeItem(key)
  }
}

async function logout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await authApi.logout()
  } finally {
    clearLocalAuth()
    router.push('/login')
    loggingOut.value = false
  }
}

const validatePhone = (rule, value, callback) => {
  if (!value) { callback(); return }
  if (!/^1[3-9]\d{9}$/.test(value)) callback(new Error('请输入正确的手机号码格式'))
  else callback()
}

const validateEmail = (rule, value, callback) => {
  if (!value) { callback(); return }
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(value)) callback(new Error('请输入正确的邮箱地址格式'))
  else callback()
}

const profileRules = {
  nickname: [
    { required: true, message: '请输入您的姓名', trigger: 'blur' },
    { min: 2, max: 20, message: '姓名长度应在 2 到 20 个字符之间', trigger: 'blur' },
  ],
  phone: [{ validator: validatePhone, trigger: 'blur' }],
  email: [{ validator: validateEmail, trigger: 'blur' }],
  bio: [{ max: 200, message: '个人简介不能超过 200 个字符', trigger: 'blur' }],
}

const validateNewPassword = (rule, value, callback) => {
  if (!value) { callback(new Error('请输入新密码')); return }
  if (value.length < 6 || value.length > 72) { callback(new Error('新密码长度需在 6 至 72 个字符之间')); return }
  if (passwordForm.oldPassword && value === passwordForm.oldPassword) { callback(new Error('新密码不能与当前密码相同')); return }
  callback()
}

const validateConfirmPassword = (rule, value, callback) => {
  if (!value) { callback(new Error('请再次输入新密码')); return }
  if (value !== passwordForm.newPassword) { callback(new Error('两次输入的新密码不一致')); return }
  callback()
}

const passwordRules = {
  oldPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [{ validator: validateNewPassword, trigger: 'blur' }],
  confirmPassword: [{ validator: validateConfirmPassword, trigger: 'blur' }],
}
</script>

<style scoped>
@font-face {
  font-family: 'Profile Brush';
  src: url('/fonts/jiangsu-profile.woff2') format('woff2');
  font-display: swap;
}

.profile-page {
  --brush: 'Profile Brush', var(--brand-display);
  --el-color-primary: var(--brand-red);
  --el-border-radius-base: var(--radius-md);
  padding-top: var(--brand-nav-height);
  min-height: 100vh;
  background: var(--surface-paper-cool);
  color: var(--ink-primary);
  font-family: var(--brand-sans);
}
.profile-page * { box-sizing: border-box; }
.profile-container {
  max-width: var(--container-std);
  margin: auto;
  padding: var(--sp-8) var(--brand-gutter) var(--sp-12);
}
.profile-page button { font-family: inherit; cursor: pointer; }
.profile-page a { color: inherit; text-decoration: none; }
.profile-page button:focus-visible,
.profile-page a:focus-visible { outline: 2px solid var(--brand-red); outline-offset: 2px; }

/* Identity Header */
.identity-header {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--sp-6);
  padding: var(--sp-6) 0 var(--sp-6);
}
.identity-avatar { border: 0; background: none; padding: 0; margin-top: var(--sp-1); }
.identity-avatar .el-avatar {
  background: var(--brand-jade);
  color: var(--brand-deep-green);
  font: 500 32px var(--brand-serif);
  outline: 1px solid var(--border-subtle);
  outline-offset: 4px;
}
.username { font-size: 12px; color: var(--ink-muted); margin: 0 0 var(--sp-1); overflow-wrap: anywhere; }
.identity-copy h1 { font: 600 30px/1.35 var(--brand-serif); margin: 0; overflow-wrap: anywhere; }
.identity-copy h1 span { font: 400 16px/1.4 var(--brand-sans); color: var(--ink-muted); display: inline-block; margin-left: var(--sp-3); }
.bio { font-size: 14px; line-height: 1.75; white-space: pre-wrap; overflow-wrap: anywhere; max-width: 660px; color: var(--ink-secondary); margin: var(--sp-2) 0 0; }
.identity-shortcuts { display: flex; flex-wrap: wrap; gap: var(--sp-2); margin-top: var(--sp-4); }
.shortcut-pill {
  display: inline-flex;
  align-items: center;
  min-height: 34px;
  padding: 0 var(--sp-3);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-primary);
  font-size: 13px;
  transition: border-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui);
}
.shortcut-pill:hover { border-color: var(--brand-red); color: var(--brand-red); }
.shortcut-pill--primary {
  background: var(--surface-overlay);
  border-color: color-mix(in srgb, var(--brand-red) 45%, var(--border-subtle));
  color: var(--brand-red);
  font-weight: 500;
}

.identity-actions { display: flex; align-items: center; gap: var(--sp-3); margin-top: var(--sp-2); }
.outline-button {
  background: var(--surface-card);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-sm);
  min-height: 40px;
  padding: 0 var(--sp-4);
  font-size: 13px;
  color: var(--ink-primary);
}
.outline-button:hover { border-color: var(--brand-red); color: var(--brand-red); }
.outline-button span { margin-left: var(--sp-2); color: var(--ink-muted); }
.account-button {
  background: var(--surface-card);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-sm);
  min-height: 40px;
  padding: 0 var(--sp-3);
  letter-spacing: 2px;
  color: var(--ink-primary);
}
.account-button:hover { border-color: var(--brand-red); color: var(--brand-red); }
.identity-error { grid-column: 2 / -1; font-size: 13px; color: var(--state-danger); }

/* 5-Metric Bar */
.metrics-bar {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  border-top: 1px solid var(--border-subtle);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--surface-overlay);
}
.metric-cell {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
  padding: var(--sp-4);
  border-right: 1px solid var(--border-subtle);
  transition: background-color var(--duration-fast) var(--ease-ui);
}
.metric-cell:last-child { border-right: 0; }
a.metric-cell:hover { background: var(--surface-card); }
a.metric-cell:hover .metric-value { color: var(--brand-red); }
.metric-label { font-size: 12px; color: var(--ink-muted); }
.metric-value {
  font: 600 22px/1.2 Georgia, var(--brand-serif);
  font-variant-numeric: tabular-nums;
  color: var(--ink-primary);
}

/* Passport Strip */
.passport-strip {
  display: grid;
  grid-template-columns: minmax(260px, 1.3fr) minmax(0, 1.2fr) auto;
  align-items: center;
  gap: var(--sp-4) var(--sp-6);
  margin-top: var(--sp-4);
  padding: var(--sp-4) var(--sp-6);
  background: var(--surface-paper-warm);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--brand-deep-green);
  color: var(--brand-deep-green);
}
.passport-strip:hover { border-color: var(--brand-deep-green); }
.passport-head { min-width: 0; }
.passport-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-3); }
.passport-title-row strong { font: 600 20px/1.3 var(--brand-serif); color: var(--ink-primary); }
.passport-rank {
  display: inline-flex;
  align-items: center;
  padding: 2px var(--sp-2);
  border: 1px solid color-mix(in srgb, var(--brand-deep-green) 40%, var(--border-subtle));
  background: var(--brand-jade);
  color: var(--brand-deep-green);
  font-size: 12px;
  border-radius: var(--radius-sm);
}
.passport-meta { margin: var(--sp-2) 0 var(--sp-2); font-size: 13px; color: var(--ink-secondary); }
.passport-meta b { font-variant-numeric: tabular-nums; color: var(--ink-primary); }
.passport-progress {
  height: 6px;
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  overflow: hidden;
}
.passport-progress__fill {
  display: block;
  height: 100%;
  background: var(--brand-red);
  transition: width var(--duration-panel) var(--ease-panel);
}
.passport-seals { display: flex; flex-wrap: wrap; gap: var(--sp-2); align-items: center; }
.mini-seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px var(--sp-2);
  border: 1px solid var(--border-subtle);
  background: var(--surface-card);
  font: 500 12px/1.2 var(--brand-serif);
  border-radius: var(--radius-sm);
}
.mini-seal--more { color: var(--ink-muted); border-color: var(--border-subtle); }
.passport-hint { font-size: 13px; color: var(--ink-muted); }
.passport-link { font-size: 13px; color: var(--brand-red); white-space: nowrap; }

/* Section Headings */
.ai-section,
.exhibition,
.collection-section,
.footprint-section { scroll-margin-top: calc(var(--brand-nav-height) + var(--sp-6)); }
.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--sp-4);
  margin: var(--sp-12) 0 var(--sp-6);
}
.section-heading h2 { font: 36px/1.2 var(--brush); margin: 0; }
.section-heading--serif h2 { font: 600 24px/1.3 var(--brand-serif); letter-spacing: 0.02em; }
.section-heading--compact { margin-top: var(--sp-12); margin-bottom: var(--sp-4); }
.heading-inline { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--sp-3); }
.heading-count { font-size: 12px; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.title-dot { color: var(--brand-red); }
.section-side { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-4); }
.text-link {
  border: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--brand-red) 45%, transparent);
  background: none;
  padding: 4px 0;
  font-size: 13px;
  color: var(--brand-red) !important;
  white-space: nowrap;
}
.profile-page .text-link:hover { border-color: var(--brand-red); }

/* AI Recent Drafts */
.ai-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-4);
}
.ai-card {
  display: flex;
  flex-direction: column;
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  min-width: 0;
}
.ai-thumb {
  border: 0;
  padding: var(--sp-2);
  background: var(--surface-inset);
  aspect-ratio: 4 / 3;
  width: 100%;
  display: grid;
  place-items: center;
  overflow: hidden;
}
.ai-thumb img { width: 100%; height: 100%; object-fit: contain; display: block; }
.ai-body { padding: var(--sp-3) var(--sp-4) var(--sp-4); display: flex; flex-direction: column; gap: var(--sp-2); flex: 1; }
.ai-meta-row { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-2); }
.ai-date { font-size: 12px; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.ai-prompt {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--ink-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}
.ai-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  padding-top: var(--sp-2);
  border-top: 1px solid var(--border-subtle);
}
.ai-action-btn {
  display: inline-flex;
  align-items: center;
  padding: 4px var(--sp-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  color: var(--ink-secondary);
  font-size: 12px;
}
.ai-action-btn:hover { border-color: var(--brand-red); color: var(--brand-red); }
.ai-action-btn--accent {
  border-color: color-mix(in srgb, var(--brand-red) 45%, var(--border-subtle));
  color: var(--brand-red);
}

.ai-empty {
  padding: var(--sp-6);
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}
.ai-empty__copy h3 { margin: 0 0 var(--sp-1); font: 600 18px/1.4 var(--brand-serif); }
.ai-empty__copy p { margin: 0; font-size: 13px; color: var(--ink-muted); line-height: 1.7; }
.ai-starters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-3); }
.starter-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  padding: var(--sp-3) var(--sp-4);
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--ink-primary);
}
.starter-chip small { font-size: 12px; color: var(--brand-red); white-space: nowrap; }
.starter-chip:hover { border-color: var(--brand-red); }

/* Works Toolbar & Exhibit Grid */
.works-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-3) var(--sp-6);
  margin-bottom: var(--sp-6);
  border-bottom: 1px solid var(--border-subtle);
}
.filter-tabs { display: flex; flex-wrap: wrap; gap: var(--sp-2) var(--sp-6); }
.filter-tabs button {
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  padding: 0 0 var(--sp-3);
  color: var(--ink-muted);
  font-size: 13px;
}
.filter-tabs button[aria-pressed='true'] { color: var(--brand-red); border-bottom-color: var(--brand-red); font-weight: 500; }
.filter-tabs span { font: 400 12px Georgia, serif; font-variant-numeric: tabular-nums; margin-left: var(--sp-2); }
.sort-tabs { display: flex; gap: var(--sp-2); padding-bottom: var(--sp-2); }
.sort-tabs button {
  padding: 4px var(--sp-3);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-muted);
  font-size: 12px;
}
.sort-tabs button[aria-pressed='true'] {
  border-color: var(--brand-deep-green);
  background: var(--brand-jade);
  color: var(--brand-deep-green);
  font-weight: 500;
}
.filter-empty {
  padding: var(--sp-8) var(--sp-4);
  text-align: center;
  border-bottom: 1px solid var(--border-subtle);
  color: var(--ink-muted);
  font-size: 14px;
}
.filter-empty p { margin: 0 0 var(--sp-3); }

.exhibit-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: var(--sp-6) var(--sp-8); }
.exhibit-card { border: 0; padding: 0; background: none; text-align: left; min-width: 0; color: inherit; }
.exhibit-card:first-child { grid-row: span 2; display: flex; flex-direction: column; }
.exhibit-image { height: 156px; background: var(--surface-inset); display: grid; place-items: center; overflow: hidden; }
.exhibit-image img { width: 100%; height: 100%; object-fit: contain; display: block; }
.exhibit-card:first-child .exhibit-image { height: 340px; width: 100%; padding: var(--sp-3); background: var(--surface-inset); }
.exhibit-card:not(:first-child) {
  display: grid;
  grid-template-columns: 42% minmax(0, 1fr);
  gap: var(--sp-4);
  align-items: start;
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: var(--sp-6);
}
.exhibit-card:nth-child(3) { padding-bottom: 0; border: 0; }
.exhibit-caption { display: flex; align-items: baseline; gap: var(--sp-4); padding: var(--sp-4) 0 0; min-width: 0; width: 100%; }
.exhibit-meta { min-width: 0; flex: 1; }
.exhibit-number { font: 16px Georgia, serif; color: var(--ink-muted); }
.exhibit-badges { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-1); margin-bottom: var(--sp-2); }
.vis-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: var(--radius-sm);
  font-size: 11px;
  border: 1px solid var(--border-subtle);
}
.vis-badge--public {
  background: color-mix(in srgb, var(--state-success) 10%, var(--surface-overlay));
  border-color: color-mix(in srgb, var(--state-success) 35%, var(--border-subtle));
  color: var(--state-success);
}
.vis-badge--private {
  background: var(--surface-inset);
  color: var(--ink-secondary);
}
.cat-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background: var(--surface-card);
  color: var(--brand-deep-green);
  font-size: 11px;
}
.card-tags { display: flex; flex-wrap: wrap; gap: var(--sp-1); margin-top: var(--sp-2); }
.mini-tag {
  font-size: 11px;
  color: var(--ink-secondary);
  background: var(--surface-inset);
  padding: 2px 6px;
  border-radius: var(--radius-sm);
}
.exhibit-caption h3 { font: 600 20px/1.4 var(--brand-serif); margin: 0; overflow-wrap: anywhere; }
.exhibit-description {
  font-size: 13px;
  color: var(--ink-secondary);
  margin: var(--sp-2) 0 0;
  line-height: 1.7;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.exhibit-sub { font-size: 12px; color: var(--ink-muted); margin: var(--sp-2) 0 0; font-variant-numeric: tabular-nums; }
.open-mark { color: var(--brand-red); font-size: 20px; flex-shrink: 0; }
.exhibit-card:not(:first-child) .exhibit-caption { padding: 0; display: block; }
.exhibit-card:not(:first-child) .exhibit-number { display: block; font-size: 12px; margin-bottom: var(--sp-2); }
.exhibit-card:not(:first-child) h3 { font-size: 18px; }
.exhibit-card:not(:first-child) .open-mark { display: none; }
.exhibit-card:hover h3,
.collection-card:hover h3 { color: var(--brand-red); }
.exhibit-count-1 { grid-template-columns: 1fr; }
.exhibit-count-1 .exhibit-card:first-child { display: grid; grid-template-columns: 1.5fr 1fr; gap: var(--sp-8); align-items: center; }
.exhibit-count-1 .exhibit-caption { padding: 0; }
.exhibit-count-2 { align-items: start; }

.exhibition-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-4);
  color: var(--ink-muted);
  font-size: 12px;
  margin-top: var(--sp-4);
  padding-bottom: var(--sp-6);
  border-bottom: 1px solid var(--border-subtle);
}
.work-list { border-bottom: 1px solid var(--border-subtle); }
.work-list button {
  width: 100%;
  min-height: 48px;
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2) var(--sp-4);
  align-items: center;
  border: 0;
  background: none;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
  padding: var(--sp-3) 0;
  color: var(--ink-primary);
  font-size: 14px;
}
.work-list button:last-child { border-bottom: 0; }
.work-list button:hover { color: var(--brand-red); }
.work-list__title { display: inline-flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); flex: 1; min-width: 180px; }
.work-list__tags { display: inline-flex; flex-wrap: wrap; gap: var(--sp-1); }
.work-list small { font-size: 12px; color: var(--ink-muted); font-variant-numeric: tabular-nums; }

.first-work { display: block; padding: var(--sp-8); background: var(--surface-overlay); border: 1px solid var(--border-subtle); }
.first-work h3 { font: 30px/1.35 var(--brush); margin: 0 0 var(--sp-3); }
.first-work p { font-size: 14px; line-height: 1.75; color: var(--ink-secondary); margin: 0 0 var(--sp-6); }
.state-button,
.studio-button { height: 44px; }
.profile-page :deep(.brand-button:not(.brand-button--serif) .brand-button__label) { font-family: var(--brush); font-size: 23px; }
.upload-link { display: block; font-size: 12px; color: var(--ink-muted) !important; margin-top: var(--sp-4); }

/* Collections + Reading Footprint + Sidebar */
.collection-layout { display: grid; grid-template-columns: minmax(0, 1fr) 264px; gap: var(--sp-12); margin-top: var(--sp-4); }
.collection-column { min-width: 0; }
.collection-section .section-heading h2 { font-size: 32px; }
.collection-filters { display: flex; flex-wrap: wrap; gap: var(--sp-2) var(--sp-6); margin-bottom: var(--sp-6); border-bottom: 1px solid var(--border-subtle); }
.collection-filters button { background: none; border: 0; border-bottom: 2px solid transparent; padding: 0 0 var(--sp-3); color: var(--ink-muted); font-size: 13px; }
.collection-filters button[aria-pressed='true'] { color: var(--brand-red); border-bottom-color: var(--brand-red); }
.collection-filters span { font: 400 12px Georgia, serif; font-variant-numeric: tabular-nums; margin-left: var(--sp-2); }
.collection-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-6); }
.collection-card {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  gap: var(--sp-4);
  border: 0;
  border-bottom: 1px solid var(--border-subtle);
  background: none;
  padding: 0 0 var(--sp-6);
  min-width: 0;
  text-align: left;
  color: inherit;
}
.collection-image { height: 124px; background: var(--surface-inset); display: grid; place-items: center; overflow: hidden; }
.collection-image img { height: 100%; width: 100%; object-fit: cover; display: block; }
.card-category { font-size: 12px; color: var(--brand-deep-green); margin: 0 0 var(--sp-1); }
.collection-card h3 { font: 600 17px/1.45 var(--brand-serif); margin: 0; overflow-wrap: anywhere; }
.card-description {
  font-size: 13px;
  color: var(--ink-muted);
  line-height: 1.7;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: var(--sp-2) 0;
}
.card-read { font-size: 12px; color: var(--brand-red); }
.image-placeholder { font: 12px var(--brand-serif); color: var(--ink-muted); padding: var(--sp-3); text-align: center; }
.more-collections { width: 100%; min-height: 44px; padding: var(--sp-3); background: none; border: 0; border-bottom: 1px solid var(--border-subtle); font-size: 13px; color: var(--brand-red); }
.collection-empty { display: flex; gap: var(--sp-6); align-items: center; padding: var(--sp-8) 0; border-block: 1px solid var(--border-subtle); min-height: 160px; }
.collection-empty h3 { font: 600 20px/1.4 var(--brand-serif); margin: 0 0 var(--sp-2); }
.collection-empty p { font-size: 13px; line-height: 1.75; color: var(--ink-muted); margin: 0 0 var(--sp-4); }

/* Recent Reading Footprint */
.footprint-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--border-subtle); }
.footprint-row {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  border-bottom: 1px solid var(--border-subtle);
}
.footprint-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2) var(--sp-3);
  padding: var(--sp-3) 0;
}
.footprint-main:hover .footprint-title { color: var(--brand-red); }
.footprint-city {
  padding: 2px var(--sp-2);
  background: var(--brand-jade);
  color: var(--brand-deep-green);
  font-size: 12px;
  border-radius: var(--radius-sm);
}
.footprint-title { font: 500 15px/1.4 var(--brand-serif); color: var(--ink-primary); }
.footprint-cat { font-size: 12px; color: var(--ink-muted); }
.footprint-main small { margin-left: auto; font-size: 12px; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.footprint-arrow { color: var(--brand-red); font-size: 13px; }
.footprint-guide {
  font-size: 12px;
  color: var(--ink-muted);
  padding: 4px var(--sp-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  white-space: nowrap;
}
.footprint-guide:hover { border-color: var(--brand-red); color: var(--brand-red); }
.footprint-empty {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  padding: var(--sp-4);
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  font-size: 13px;
  color: var(--ink-muted);
}
.footprint-empty__links { display: flex; gap: var(--sp-4); }

/* Studio Sidebar Note */
.studio-note { margin-top: var(--sp-12); padding: var(--sp-6); background: #f1e8cc; border-top: 3px solid #8b7651; align-self: start; }
.studio-note h2 { font: 34px/1.3 var(--brush); margin: var(--sp-2) 0 var(--sp-4); color: var(--ink-primary); }
.studio-note h2 span { display: block; white-space: nowrap; }
.studio-note > p { font-size: 13px; line-height: 1.75; color: var(--ink-secondary); margin: 0 0 var(--sp-6); }
.studio-note > a { display: flex; justify-content: space-between; font-size: 13px; padding: var(--sp-3) 0; color: var(--ink-primary); border-bottom: 1px solid #d9cea9; }
.studio-note > a:hover { color: var(--brand-red); }
.studio-foot { display: flex; justify-content: space-between; align-items: center; font-size: 12px; padding-top: var(--sp-3); color: var(--ink-secondary); }

/* States & Dialogs */
.error-note { padding: var(--sp-6) 0; font-size: 13px; color: var(--ink-muted); line-height: 1.75; }
.error-note button { margin-left: var(--sp-4); }
.loading-shelf { background: var(--surface-inset); padding: var(--sp-8); min-height: 160px; }
.loading-shelf i { display: block; width: 60%; height: 56px; background: #e2e5d9; }
.loading-shelf p { font-size: 13px; color: var(--ink-muted); margin-top: var(--sp-3); }

.avatar-upload-section { display: flex; align-items: center; gap: var(--sp-6); margin: var(--sp-3) 0 var(--sp-6); }
.avatar-preview { position: relative; cursor: pointer; }
.avatar-upload-overlay { position: absolute; bottom: 0; right: 0; background: var(--surface-overlay); color: var(--brand-red); padding: 4px; }
.avatar-upload-tips p { font-size: 12px; color: var(--ink-muted); line-height: 1.7; margin: var(--sp-1) 0 0; }
.dialog-footer { display: flex; justify-content: flex-end; gap: var(--sp-3); align-items: center; }
.save-btn { height: 44px; }
.profile-form :deep(.el-input__wrapper),
.profile-form :deep(.el-textarea__inner) {
  box-shadow: 0 0 0 1px var(--border-control) inset;
  border-radius: var(--radius-md);
  background: var(--surface-card);
}
.profile-form :deep(.el-input__wrapper.is-focus),
.profile-form :deep(.el-textarea__inner:focus) { box-shadow: 0 0 0 1px var(--brand-red) inset; }
.dialog-inline-error {
  margin: 0 0 var(--sp-4);
  padding: var(--sp-3) var(--sp-4);
  background: color-mix(in srgb, var(--state-danger) 8%, var(--surface-overlay));
  border: 1px solid color-mix(in srgb, var(--state-danger) 40%, var(--border-subtle));
  color: var(--state-danger);
  font-size: 13px;
}
.security-tip { font-size: 12px; color: var(--ink-muted); margin: var(--sp-2) 0 0; line-height: 1.7; }

.detail-article { font: 14px/1.85 var(--brand-sans); color: var(--ink-primary); overflow-wrap: anywhere; }
.detail-article img { width: 100%; max-height: 440px; object-fit: contain; background: var(--surface-inset); display: block; }
.detail-meta-strip { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); margin: var(--sp-4) 0 var(--sp-3); }
.detail-date { font-size: 12px; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.detail-body-text { margin: 0 0 var(--sp-4); white-space: pre-wrap; color: var(--ink-secondary); }
.detail-tags { display: flex; flex-wrap: wrap; gap: var(--sp-2); margin-bottom: var(--sp-4); }
.detail-action-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-3);
  padding-top: var(--sp-4);
  border-top: 1px solid var(--border-subtle);
}

@media (max-width: 1023px) {
  .metrics-bar { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .metric-cell { border-bottom: 1px solid var(--border-subtle); }
  .passport-strip { grid-template-columns: 1fr; }
  .ai-grid,
  .ai-starters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .collection-layout { grid-template-columns: 1fr; gap: var(--sp-8); }
  .collection-grid { grid-template-columns: 1fr; }
  .studio-note { margin-top: 0; }
}

@media (max-width: 767px) {
  .profile-container { padding-top: var(--sp-6); }
  .identity-header { grid-template-columns: 64px minmax(0, 1fr); gap: var(--sp-4); padding: var(--sp-4) 0; }
  .identity-avatar .el-avatar { width: 64px !important; height: 64px !important; font-size: 26px; }
  .identity-copy h1 { font-size: 24px; }
  .identity-copy h1 span { display: block; margin: var(--sp-1) 0 0; font-size: 13px; }
  .identity-actions { grid-column: 1 / -1; justify-self: start; margin-top: 0; }
  .identity-error { grid-column: 1 / -1; }
  .metrics-bar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .metric-cell:nth-child(even) { border-right: 0; }
  .metric-cell:last-child { grid-column: 1 / -1; border-right: 0; border-bottom: 0; }
  .passport-strip { padding: var(--sp-4); }
  .ai-grid,
  .ai-starters { grid-template-columns: 1fr; }
  .section-heading { margin: var(--sp-8) 0 var(--sp-4); gap: var(--sp-3); }
  .section-heading h2 { font-size: 30px; }
  .section-heading--serif h2 { font-size: 22px; }
  .exhibit-grid { grid-template-columns: 1fr; gap: var(--sp-6); }
  .exhibit-card:first-child { grid-row: auto; }
  .exhibit-card:first-child .exhibit-image { height: 240px; }
  .exhibit-card:not(:first-child) { grid-template-columns: 1fr; }
  .exhibit-count-1 .exhibit-card:first-child { display: flex; gap: 0; }
  .collection-card { grid-template-columns: 96px minmax(0, 1fr); }
  .collection-image { height: 112px; }
  .studio-note h2 span { display: inline-block; margin-right: var(--sp-2); }
  .footprint-main small { margin-left: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .profile-page * { transition: none !important; animation: none !important; }
}
</style>
<style>
.profile-edit-dialog .brand-button:not(.brand-button--serif) .brand-button__label {
  font-family: 'Profile Brush', var(--brand-display);
}
</style>
