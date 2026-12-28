<template>
  <main class="works-page">
    <div class="works-shell">
      <header class="page-header">
        <div>
          <h1>我的文化作品</h1>
          <span>管理与发布你的原创江苏文化创作。</span>
        </div>
        <div v-if="loggedIn" class="header-links">
          <router-link to="/profile" class="ui-btn-secondary">返回个人主页</router-link>
          <router-link to="/design" class="ui-btn-secondary">前往 AI 画室 ↗</router-link>
        </div>
      </header>

      <section v-if="!loggedIn" class="notice">
        <h2>登录后开始收藏你的创作</h2>
        <BrandButton @click="router.push('/login?redirect=/works')">前往登录</BrandButton>
      </section>

      <template v-else>
        <!-- Publish Workbench -->
        <section class="workbench" aria-labelledby="publish-heading">
          <div class="workbench-top">
            <div>
              <h2 id="publish-heading">发布新作品</h2>
              <p class="workbench-sub">支持本地上传原创画作，或直接引入 AI 画室云端画稿并补全文化档案。</p>
            </div>
            <div class="mode-tabs" role="tablist" aria-label="作品发布方式">
              <button
                type="button"
                role="tab"
                :aria-selected="publishMode === 'upload'"
                class="mode-tab"
                :class="{ 'is-active': publishMode === 'upload' }"
                @click="switchPublishMode('upload')"
              >本地上传作品</button>
              <button
                type="button"
                role="tab"
                :aria-selected="publishMode === 'ai'"
                class="mode-tab"
                :class="{ 'is-active': publishMode === 'ai' }"
                @click="switchPublishMode('ai')"
              >从 AI 画室引入</button>
            </div>
          </div>

          <div class="workbench-grid">
            <!-- Left Column: Form -->
            <form class="workbench-form" @submit.prevent="submitPublish">
              <p class="ui-privacy-notice" role="note">
                {{ form.isPublic
                  ? '公开发布的作品对所有访客可见，请勿上传包含个人私密信息、证件或未获授权的图片。'
                  : '仅自己可见的私密草稿不会出现在社区图库；仍请妥善保护个人隐私并确认图片权利。' }}
              </p>

              <!-- Mode A: Local Upload Dropzone -->
              <div v-if="publishMode === 'upload'" class="field-group">
                <span class="field-label">作品图片 <em>*</em></span>
                <div
                  class="dropzone"
                  :class="{ 'is-dragover': isDragging, 'has-file': Boolean(file) }"
                  role="button"
                  tabindex="0"
                  aria-label="点击或拖拽上传作品图片"
                  @click="triggerFilePicker"
                  @keydown.enter.prevent="triggerFilePicker"
                  @keydown.space.prevent="triggerFilePicker"
                  @dragover.prevent="isDragging = true"
                  @dragleave.prevent="isDragging = false"
                  @drop.prevent="onDropFile"
                >
                  <input
                    ref="fileInput"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    class="sr-input"
                    @change="onFileChange"
                  />
                  <template v-if="!file">
                    <p class="dropzone__title">点击选择图片，或将作品拖拽至此</p>
                    <p class="dropzone__hint">仅支持 JPG、PNG、WebP 格式，单张不超过 5 MB</p>
                  </template>
                  <div v-else class="file-picked" @click.stop>
                    <img v-media-guard v-if="preview" :src="preview" alt="作品预览" class="file-picked__thumb" />
                    <div class="file-picked__meta">
                      <strong class="file-picked__name">{{ file.name }}</strong>
                      <p class="file-picked__stats">
                        <span>{{ formatFileSize(file.size) }}</span>
                        <span v-if="imageDims">{{ imageDims.width }} × {{ imageDims.height }} px</span>
                        <span>{{ file.type.replace('image/', '').toUpperCase() }}</span>
                      </p>
                      <div class="file-picked__actions">
                        <button type="button" class="mini-action" @click="triggerFilePicker">重新选择</button>
                        <button type="button" class="mini-action mini-action--danger" @click="clearSelectedFile">清空重选</button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Mode B: AI Studio Picker -->
              <div v-else class="field-group">
                <div class="ai-picker-head">
                  <span class="field-label">选择 AI 画室云端画稿 <em>*</em></span>
                  <button type="button" class="ui-btn-text" :disabled="aiHistoryLoading" @click="loadAiHistory(true)">
                    {{ aiHistoryLoading ? '刷新中…' : '刷新画稿' }}
                  </button>
                </div>

                <div v-if="aiHistoryLoading" class="picker-state" role="status">正在读取 AI 画室创作记录…</div>
                <div v-else-if="aiHistoryError" class="picker-state picker-state--error" role="status">
                  <span>{{ aiHistoryError }}</span>
                  <button type="button" class="ui-btn-text" @click="loadAiHistory(true)">重试</button>
                </div>
                <div v-else-if="!aiDrafts.length" class="picker-state">
                  <span>{{ aiHistoryLocal ? '本地模式下的画稿仅保存在浏览器画室，请先在画室下载图片或切回本地上传。' : '暂无已生成的云端 AI 画稿，去画室创作一幅吧。' }}</span>
                  <router-link to="/design" class="ui-btn-text">前往 AI 画室创作 ↗</router-link>
                </div>
                <div v-else class="ai-picker-grid" role="listbox" aria-label="AI 画室成功记录">
                  <button
                    v-for="draft in aiDrafts"
                    :key="draft.id"
                    type="button"
                    role="option"
                    :aria-selected="selectedGenerationId === draft.id"
                    class="ai-option"
                    :class="{ 'is-selected': selectedGenerationId === draft.id }"
                    @click="selectAiDraft(draft)"
                  >
                    <div class="ai-option__img">
                      <img v-media-guard loading="lazy" :src="draft.url" :alt="draft.prompt || 'AI 画稿'" />
                    </div>
                    <div class="ai-option__copy">
                      <span class="ui-source-tag ui-source-tag--ai">AI 生成</span>
                      <p>{{ draft.prompt || '未记录提示词' }}</p>
                      <small v-if="draft.dateLabel">{{ draft.dateLabel }}</small>
                    </div>
                  </button>
                </div>
              </div>

              <!-- Core Metadata -->
              <div class="field-row">
                <label class="field-group">
                  <span class="field-label">作品名称 <em>*</em> <small>{{ form.title.length }}/200</small></span>
                  <input
                    v-model.trim="form.title"
                    class="ui-input"
                    maxlength="200"
                    required
                    placeholder="例如：云锦中的江南"
                  />
                </label>

                <label class="field-group">
                  <span class="field-label">作品分类</span>
                  <select v-model="form.category" class="ui-input ui-select">
                    <option value="">请选择分类</option>
                    <option v-for="cat in WORK_CATEGORIES" :key="cat.value" :value="cat.value">{{ cat.label }}</option>
                  </select>
                </label>
              </div>

              <label class="field-group">
                <span class="field-label">创作说明 <small>{{ form.description.length }}/1000</small></span>
                <textarea
                  v-model.trim="form.description"
                  class="ui-textarea"
                  maxlength="1000"
                  rows="3"
                  placeholder="说说你使用的江苏文化元素、技法灵感与创作思路"
                />
              </label>

              <div class="field-row">
                <div class="field-group">
                  <label class="field-label" for="work-element-input">关联文化元素 / 江苏城市</label>
                  <input
                    id="work-element-input"
                    v-model.trim="form.culturalElement"
                    class="ui-input"
                    maxlength="100"
                    placeholder="可手填，或点击下方城市/非遗快捷点选"
                  />
                </div>

                <div class="field-group">
                  <label class="field-label" for="work-style-input">创作风格</label>
                  <input
                    id="work-style-input"
                    v-model.trim="form.style"
                    class="ui-input"
                    maxlength="80"
                    placeholder="例如：水墨工笔、现代国潮"
                  />
                </div>
              </div>

              <div class="preset-strip">
                <div class="preset-line">
                  <span class="preset-label">十三市：</span>
                  <div class="chip-wrap">
                    <button
                      v-for="city in JIANGSU_CITIES"
                      :key="city"
                      type="button"
                      class="chip-btn"
                      :class="{ 'is-active': form.culturalElement === city }"
                      @click="form.culturalElement = form.culturalElement === city ? '' : city"
                    >{{ city }}</button>
                  </div>
                </div>
                <div class="preset-line">
                  <span class="preset-label">非遗词条：</span>
                  <div class="chip-wrap">
                    <button
                      v-for="el in HERITAGE_ELEMENT_PRESETS"
                      :key="el"
                      type="button"
                      class="chip-btn"
                      :class="{ 'is-active': form.culturalElement === el }"
                      @click="form.culturalElement = form.culturalElement === el ? '' : el"
                    >{{ el }}</button>
                  </div>
                </div>
                <div class="preset-line">
                  <span class="preset-label">风格快选：</span>
                  <div class="chip-wrap">
                    <button
                      v-for="st in WORK_STYLES"
                      :key="st"
                      type="button"
                      class="chip-btn"
                      :class="{ 'is-active': form.style === st }"
                      @click="form.style = form.style === st ? '' : st"
                    >{{ st }}</button>
                  </div>
                </div>
              </div>

              <!-- Tags Editor -->
              <div class="field-group">
                <span class="field-label">主题标签 <small>{{ form.tags.length }}/5（每项 ≤ 30 字）</small></span>
                <div class="tag-editor">
                  <span v-for="(tag, idx) in form.tags" :key="tag" class="selected-tag">
                    #{{ tag }}
                    <button type="button" :aria-label="`移除标签 ${tag}`" @click="removeFormTag(idx)">×</button>
                  </span>
                  <input
                    v-if="form.tags.length < 5"
                    v-model="tagInput"
                    type="text"
                    class="tag-input"
                    maxlength="30"
                    placeholder="输入标签后按回车添加"
                    @keydown.enter.prevent.stop="addFormTag()"
                    @keypress.enter.prevent.stop
                  />
                  <button
                    v-if="form.tags.length < 5 && tagInput.trim()"
                    type="button"
                    class="mini-action"
                    @click="addFormTag()"
                  >添加</button>
                </div>
                <div class="preset-line">
                  <span class="preset-label">推荐标签：</span>
                  <div class="chip-wrap">
                    <button
                      v-for="tag in RECOMMENDED_WORK_TAGS"
                      :key="tag"
                      type="button"
                      class="chip-btn"
                      :class="{ 'is-active': form.tags.includes(tag) }"
                      :disabled="!form.tags.includes(tag) && form.tags.length >= 5"
                      @click="toggleFormTag(tag)"
                    >#{{ tag }}</button>
                  </div>
                </div>
              </div>

              <!-- Visibility & Download Toggles -->
              <div class="toggle-grid">
                <fieldset class="toggle-box">
                  <legend>发布可见性</legend>
                  <div class="segment-group">
                    <button
                      type="button"
                      class="segment-btn"
                      :aria-pressed="form.isPublic"
                      @click="form.isPublic = true"
                    >公开发布到社区图库</button>
                    <button
                      type="button"
                      class="segment-btn"
                      :aria-pressed="!form.isPublic"
                      @click="form.isPublic = false"
                    >仅自己可见</button>
                  </div>
                </fieldset>

                <fieldset class="toggle-box">
                  <legend>下载授权</legend>
                  <div class="segment-group">
                    <button
                      type="button"
                      class="segment-btn"
                      :aria-pressed="!form.allowDownload"
                      @click="form.allowDownload = false"
                    >仅站内浏览</button>
                    <button
                      type="button"
                      class="segment-btn"
                      :aria-pressed="form.allowDownload"
                      @click="form.allowDownload = true"
                    >允许访客下载</button>
                  </div>
                </fieldset>
              </div>

              <div class="actions">
                <span class="status-text" :class="{ 'is-error': messageIsError }" role="status">{{ message }}</span>
                <BrandButton type="submit" :loading="busy" :disabled="!canSubmitPublish">
                  {{ busy ? '正在保存…' : (form.isPublic ? '发布作品' : '保存草稿') }}
                </BrandButton>
              </div>
            </form>

            <!-- Right Column: Live Community Gallery Card Preview -->
            <aside class="preview-column" aria-label="社区图库实时预览">
              <div class="preview-sticky">
                <div class="preview-header">
                  <span>社区图库实时预览</span>
                  <small>所见即所得</small>
                </div>
                <article class="gallery-preview-card">
                  <div class="preview-media">
                    <img v-media-guard v-if="livePreviewImage" :src="livePreviewImage" :alt="form.title || '作品实时预览'" />
                    <div v-else class="preview-placeholder">
                      <span>{{ publishMode === 'ai' ? '在左侧选择一幅 AI 画稿' : '上传图片后在此实时呈现' }}</span>
                    </div>
                  </div>
                  <div class="preview-body">
                    <div class="preview-badges">
                      <span class="vis-badge" :class="form.isPublic ? 'vis-badge--public' : 'vis-badge--private'">
                        {{ form.isPublic ? '公开' : '仅自己可见' }}
                      </span>
                      <span v-if="publishMode === 'ai'" class="ui-source-tag ui-source-tag--ai">AI 生成</span>
                      <span v-if="form.allowDownload" class="cat-badge">可下载</span>
                    </div>
                    <p v-if="form.category || form.culturalElement || form.style" class="preview-eyebrow">
                      {{ [workCategoryLabel(form.category), form.culturalElement, form.style].filter(Boolean).join(' · ') }}
                    </p>
                    <h3>{{ form.title || '未命名江苏文化作品' }}</h3>
                    <p class="preview-desc">{{ form.description || '填写创作说明后，将展示在这里供社区读者了解作品背后的文化脉络。' }}</p>
                    <div v-if="form.tags.length" class="preview-tags">
                      <span v-for="tag in form.tags" :key="tag" class="mini-tag">#{{ tag }}</span>
                    </div>
                    <div class="preview-author">
                      <span class="preview-avatar">{{ currentNickname.slice(0, 1) || '我' }}</span>
                      <span>{{ currentNickname || '创作者' }}</span>
                      <small>0 赞 · 预览</small>
                    </div>
                  </div>
                </article>
              </div>
            </aside>
          </div>
        </section>

        <!-- Saved Works Management -->
        <section class="gallery" aria-labelledby="saved-works-title">
          <div class="gallery-heading">
            <div>
              <h2 id="saved-works-title">已保存的作品</h2>
              <span class="gallery-count">共 {{ works.length }} 件，当前筛选 {{ filteredWorks.length }} 件</span>
            </div>
            <div class="gallery-controls">
              <select v-model="categoryFilter" class="ui-input control-select" aria-label="按分类筛选">
                <option value="">全部分类</option>
                <option v-for="cat in availableCategories" :key="cat.value" :value="cat.value">{{ cat.label }}</option>
              </select>
              <select v-model="sortBy" class="ui-input control-select" aria-label="排序方式">
                <option value="latest">按最新创建</option>
                <option value="likes">按获赞最多</option>
              </select>
              <input
                v-model.trim="search"
                class="ui-input control-search"
                placeholder="搜索名称、说明、标签或元素"
                aria-label="搜索作品名称"
              />
            </div>
          </div>

          <nav v-if="works.length" class="status-tabs" aria-label="作品状态筛选">
            <button
              v-for="tab in statusFilterTabs"
              :key="tab.id"
              type="button"
              :aria-pressed="statusFilter === tab.id"
              @click="statusFilter = tab.id"
            >
              {{ tab.label }}<span>{{ tab.count }}</span>
            </button>
          </nav>

          <p v-if="loading" class="list-state" role="status">正在加载作品…</p>
          <div v-else-if="loadError" class="list-state list-state--error" role="status">
            <span>{{ loadError }}</span>
            <button type="button" class="ui-btn-text" @click="loadWorks">重新加载</button>
          </div>
          <div v-else-if="!works.length" class="list-state">
            暂无作品，在上方上传或引入第一幅创作吧。
          </div>
          <div v-else-if="!filteredWorks.length" class="list-state">
            <span>当前筛选条件下暂无作品。</span>
            <button type="button" class="ui-btn-text" @click="resetListFilters">重置筛选</button>
          </div>

          <div v-else class="work-grid">
            <article v-for="work in filteredWorks" :key="work.id" class="work-card">
              <button type="button" class="work-card__media" :aria-label="`查看大图：${work.title}`" @click="viewingWork = work">
                <img v-media-guard loading="lazy" v-if="work.imageUrl" :src="work.imageUrl" :alt="work.title" />
                <span v-else class="preview-placeholder">暂未提供影像</span>
              </button>

              <div class="work-card__body">
                <div class="preview-badges">
                  <span class="vis-badge" :class="work._isPublic ? 'vis-badge--public' : 'vis-badge--private'">
                    {{ work._isPublic ? '公开' : '仅自己可见' }}
                  </span>
                  <span v-if="work._aiGenerated" class="ui-source-tag ui-source-tag--ai">AI 生成</span>
                  <span v-if="work.allowDownload" class="cat-badge">可下载</span>
                </div>

                <h3>{{ work.title }}</h3>

                <p v-if="work._categoryLabel || work.culturalElement || work.style" class="work-card__meta">
                  {{ [work._categoryLabel, work.culturalElement, work.style].filter(Boolean).join(' · ') }}
                </p>

                <p class="work-card__desc">{{ work.description || '暂未填写创作说明。' }}</p>

                <div v-if="work._tags.length" class="preview-tags">
                  <span v-for="tag in work._tags" :key="tag" class="mini-tag">#{{ tag }}</span>
                </div>

                <p class="work-card__stats">
                  <span>赞 {{ work.likeCount || 0 }}</span>
                  <span>浏览 {{ work.viewCount || 0 }}</span>
                  <span v-if="work._dateLabel">{{ work._dateLabel }}</span>
                </p>

                <div class="work-card__actions">
                  <button type="button" class="mini-action" @click="openEditWork(work)">编辑</button>
                  <button
                    type="button"
                    class="mini-action"
                    :disabled="busyIds.has(work.id)"
                    @click="toggleWorkVisibility(work)"
                  >
                    {{ busyIds.has(work.id) ? '处理中…' : (work._isPublic ? '设为私密' : '设为公开') }}
                  </button>
                  <button type="button" class="mini-action" @click="viewingWork = work">大图</button>
                  <button
                    v-if="work._isPublic"
                    type="button"
                    class="mini-action"
                    @click="copyGalleryLink(work)"
                  >图库链接</button>
                  <button
                    type="button"
                    class="mini-action mini-action--danger"
                    :disabled="busyIds.has(work.id)"
                    @click="confirmDeleteWork(work)"
                  >删除</button>
                </div>
              </div>
            </article>
          </div>
        </section>
      </template>
    </div>

    <!-- Edit Work Modal -->
    <el-dialog
      v-model="editDialogOpen"
      title="编辑作品信息"
      width="min(640px, calc(100vw - 32px))"
      :close-on-click-modal="false"
      :close-on-press-escape="!editSaving"
      :show-close="!editSaving"
    >
      <p v-if="editError" class="dialog-inline-error" role="alert">{{ editError }}</p>
      <form class="edit-form" @submit.prevent="saveEditWork">
        <div class="field-row">
          <label class="field-group">
            <span class="field-label">作品名称 <em>*</em></span>
            <input v-model.trim="editForm.title" class="ui-input" maxlength="200" required />
          </label>
          <label class="field-group">
            <span class="field-label">作品分类</span>
            <select v-model="editForm.category" class="ui-input ui-select">
              <option value="">请选择分类</option>
              <option v-for="cat in editCategoryOptions" :key="cat.value" :value="cat.value">{{ cat.label }}</option>
            </select>
          </label>
        </div>

        <label class="field-group">
          <span class="field-label">创作说明 <small>{{ editForm.description.length }}/1000</small></span>
          <textarea v-model.trim="editForm.description" class="ui-textarea" maxlength="1000" rows="3" />
        </label>

        <div class="field-row">
          <label class="field-group">
            <span class="field-label">关联文化元素 / 江苏城市</span>
            <input v-model.trim="editForm.culturalElement" class="ui-input" maxlength="100" />
          </label>
          <label class="field-group">
            <span class="field-label">创作风格</span>
            <input v-model.trim="editForm.style" class="ui-input" maxlength="80" />
          </label>
        </div>

        <div class="field-group">
          <span class="field-label">主题标签 <small>{{ editForm.tags.length }}/5</small></span>
          <div class="tag-editor">
            <span v-for="(tag, idx) in editForm.tags" :key="tag" class="selected-tag">
              #{{ tag }}
              <button type="button" :aria-label="`移除标签 ${tag}`" @click="editForm.tags.splice(idx, 1)">×</button>
            </span>
            <input
              v-if="editForm.tags.length < 5"
              v-model="editTagInput"
              type="text"
              class="tag-input"
              maxlength="30"
              placeholder="输入标签后按回车添加"
              @keydown.enter.prevent.stop="addEditTag()"
              @keypress.enter.prevent.stop
            />
            <button v-if="editForm.tags.length < 5 && editTagInput.trim()" type="button" class="mini-action" @click="addEditTag()">添加</button>
          </div>
        </div>

        <div class="toggle-grid">
          <fieldset class="toggle-box">
            <legend>发布可见性</legend>
            <div class="segment-group">
              <button type="button" class="segment-btn" :aria-pressed="editForm.isPublic" @click="editForm.isPublic = true">公开发布</button>
              <button type="button" class="segment-btn" :aria-pressed="!editForm.isPublic" @click="editForm.isPublic = false">仅自己可见</button>
            </div>
          </fieldset>
          <fieldset class="toggle-box">
            <legend>下载授权</legend>
            <div class="segment-group">
              <button type="button" class="segment-btn" :aria-pressed="!editForm.allowDownload" @click="editForm.allowDownload = false">仅站内浏览</button>
              <button type="button" class="segment-btn" :aria-pressed="editForm.allowDownload" @click="editForm.allowDownload = true">允许访客下载</button>
            </div>
          </fieldset>
        </div>
      </form>
      <template #footer>
        <div class="dialog-footer">
          <button type="button" class="ui-btn-secondary" :disabled="editSaving" @click="editDialogOpen = false">取消</button>
          <BrandButton :loading="editSaving" @click="saveEditWork">{{ editSaving ? '保存中…' : '保存修改' }}</BrandButton>
        </div>
      </template>
    </el-dialog>

    <!-- View Large Work Modal -->
    <el-dialog
      :model-value="!!viewingWork"
      @update:model-value="viewingWork = null"
      :title="viewingWork?.title || '作品详情'"
      width="min(820px, calc(100vw - 32px))"
      destroy-on-close
    >
      <article v-if="viewingWork" class="view-modal">
        <div class="view-modal__img">
          <img v-media-guard v-if="viewingWork.imageUrl" :src="viewingWork.imageUrl" :alt="viewingWork.title" />
        </div>
        <div class="preview-badges">
          <span class="vis-badge" :class="viewingWork._isPublic ? 'vis-badge--public' : 'vis-badge--private'">
            {{ viewingWork._isPublic ? '公开作品' : '仅自己可见' }}
          </span>
          <span v-if="viewingWork._aiGenerated" class="ui-source-tag ui-source-tag--ai">AI 生成</span>
          <span v-if="viewingWork._categoryLabel" class="cat-badge">{{ viewingWork._categoryLabel }}</span>
          <span v-if="viewingWork.culturalElement" class="cat-badge">{{ viewingWork.culturalElement }}</span>
          <span v-if="viewingWork.style" class="cat-badge">{{ viewingWork.style }}</span>
        </div>
        <p class="view-modal__desc">{{ viewingWork.description || '暂未填写创作说明。' }}</p>
        <div v-if="viewingWork._tags.length" class="preview-tags">
          <span v-for="tag in viewingWork._tags" :key="tag" class="mini-tag">#{{ tag }}</span>
        </div>
        <div class="view-modal__actions">
          <button type="button" class="ui-btn-secondary" @click="openEditFromViewer(viewingWork)">编辑信息</button>
          <router-link v-if="viewingWork._isPublic" :to="{ path: '/gallery', query: { id: String(viewingWork.id) } }" class="ui-btn-secondary">在社区图库查看 ↗</router-link>
          <button v-if="viewingWork._isPublic" type="button" class="ui-btn-secondary" @click="copyGalleryLink(viewingWork)">复制图库链接</button>
        </div>
      </article>
    </el-dialog>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElDialog, ElMessage, ElMessageBox } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/message/style/css'
import 'element-plus/es/components/message-box/style/css'
import BrandButton from '@/components/BrandButton.vue'
import {
  HERITAGE_ELEMENT_PRESETS,
  JIANGSU_CITIES,
  RECOMMENDED_WORK_TAGS,
  WORK_CATEGORIES,
  WORK_STYLES,
  copyTextToClipboard,
  formatFileSize,
  formatWorkDate,
  isAiGeneratedWork,
  isWorkPublic,
  normalizeWorkTags,
  workCategoryLabel,
  workTimestamp,
} from '@/data/workOptions'
import { del, get, getToken, post, put, upload } from '@/utils/api/request'

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

const route = useRoute()
const router = useRouter()
const loggedIn = ref(Boolean(getToken()))
const currentNickname = computed(() => localStorage.getItem('nickname') || localStorage.getItem('username') || '创作者')

const publishMode = ref('upload')
const loading = ref(false)
const loadError = ref('')
const busy = ref(false)
const message = ref('')
const messageIsError = ref(false)
const works = ref([])
const busyIds = ref(new Set())

// Publish form state
const form = reactive({
  title: '',
  description: '',
  category: '',
  culturalElement: '',
  style: '',
  tags: [],
  isPublic: true,
  allowDownload: false,
})
const tagInput = ref('')
const file = ref(null)
const fileInput = ref(null)
const preview = ref('')
const imageDims = ref(null)
const isDragging = ref(false)

// AI Studio import state
const aiDrafts = ref([])
const aiHistoryLoaded = ref(false)
const aiHistoryLoading = ref(false)
const aiHistoryError = ref('')
const aiHistoryLocal = ref(false)
const selectedGenerationId = ref(null)

// Saved list filter state
const statusFilter = ref('all')
const categoryFilter = ref('')
const sortBy = ref('latest')
const search = ref('')

// Edit & view dialogs
const editDialogOpen = ref(false)
const editSaving = ref(false)
const editError = ref('')
const editTagInput = ref('')
const editForm = reactive({
  id: null,
  title: '',
  description: '',
  category: '',
  culturalElement: '',
  style: '',
  tags: [],
  isPublic: true,
  allowDownload: false,
})
const viewingWork = ref(null)

const selectedAiDraft = computed(() => aiDrafts.value.find((item) => item.id === selectedGenerationId.value) || null)
const livePreviewImage = computed(() => (
  publishMode.value === 'ai' ? (selectedAiDraft.value?.url || '') : preview.value
))
const canSubmitPublish = computed(() => {
  if (busy.value || !form.title.trim()) return false
  return publishMode.value === 'ai' ? Boolean(selectedAiDraft.value) : Boolean(file.value)
})

const normalizedWorks = computed(() => works.value.map((work) => ({
  ...work,
  _isPublic: isWorkPublic(work),
  _aiGenerated: isAiGeneratedWork(work),
  _categoryLabel: workCategoryLabel(work.category),
  _tags: normalizeWorkTags(work.tags),
  _ts: workTimestamp(work),
  _dateLabel: formatWorkDate(workTimestamp(work)),
})))

const statusFilterTabs = computed(() => [
  { id: 'all', label: '全部', count: normalizedWorks.value.length },
  { id: 'public', label: '公开', count: normalizedWorks.value.filter((item) => item._isPublic).length },
  { id: 'private', label: '仅自己可见', count: normalizedWorks.value.filter((item) => !item._isPublic).length },
  { id: 'ai', label: 'AI 生成', count: normalizedWorks.value.filter((item) => item._aiGenerated).length },
])

const availableCategories = computed(() => {
  const map = new Map()
  for (const cat of WORK_CATEGORIES) map.set(cat.value, cat.label)
  for (const work of normalizedWorks.value) {
    if (work.category && !map.has(work.category)) {
      map.set(work.category, work._categoryLabel || work.category)
    }
  }
  return [...map.entries()].map(([value, label]) => ({ value, label }))
})

const editCategoryOptions = computed(() => {
  const list = [...WORK_CATEGORIES]
  if (editForm.category && !list.some((item) => item.value === editForm.category)) {
    list.unshift({ value: editForm.category, label: workCategoryLabel(editForm.category) || editForm.category })
  }
  return list
})

const filteredWorks = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = normalizedWorks.value.filter((work) => {
    if (statusFilter.value === 'public' && !work._isPublic) return false
    if (statusFilter.value === 'private' && work._isPublic) return false
    if (statusFilter.value === 'ai' && !work._aiGenerated) return false
    if (categoryFilter.value && work.category !== categoryFilter.value && work._categoryLabel !== categoryFilter.value) return false
    if (!q) return true
    const haystack = [
      work.title,
      work.description,
      work.culturalElement,
      work.style,
      work._categoryLabel,
      ...work._tags,
    ].join(' ').toLowerCase()
    return haystack.includes(q)
  })
  return [...list].sort((a, b) => {
    if (sortBy.value === 'likes') return ((Number(b.likeCount) || 0) - (Number(a.likeCount) || 0)) || (b._ts - a._ts)
    return b._ts - a._ts
  })
})

function setStatus(text, isError = false) {
  message.value = text
  messageIsError.value = isError
}

function triggerFilePicker() {
  fileInput.value?.click()
}

function clearSelectedFile() {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = ''
  file.value = null
  imageDims.value = null
  if (fileInput.value) fileInput.value.value = ''
}

function acceptImageFile(picked) {
  if (!picked) return
  if (!ALLOWED_MIME.includes(picked.type)) {
    setStatus('仅支持 JPG、PNG、WebP 格式的图片', true)
    return
  }
  if (picked.size < 1 || picked.size > MAX_BYTES) {
    setStatus('图片大小不能超过 5 MB', true)
    return
  }
  clearSelectedFile()
  setStatus('')
  file.value = picked
  const url = URL.createObjectURL(picked)
  preview.value = url
  const img = new Image()
  img.onload = () => {
    if (preview.value === url) imageDims.value = { width: img.naturalWidth, height: img.naturalHeight }
  }
  img.src = url
}

function onFileChange(event) {
  acceptImageFile(event.target.files?.[0] || null)
}

function onDropFile(event) {
  isDragging.value = false
  acceptImageFile(event.dataTransfer?.files?.[0] || null)
}

function addFormTag(raw = tagInput.value) {
  const clean = String(raw || '').trim().replace(/^#+/, '').slice(0, 30)
  if (!clean) return
  if (form.tags.includes(clean)) { tagInput.value = ''; return }
  if (form.tags.length >= 5) {
    ElMessage.warning('最多可添加 5 个标签')
    return
  }
  form.tags.push(clean)
  tagInput.value = ''
}

function removeFormTag(index) {
  form.tags.splice(index, 1)
}

function toggleFormTag(tag) {
  const idx = form.tags.indexOf(tag)
  if (idx >= 0) form.tags.splice(idx, 1)
  else addFormTag(tag)
}

function addEditTag() {
  const clean = editTagInput.value.trim().replace(/^#+/, '').slice(0, 30)
  if (!clean) return
  if (!editForm.tags.includes(clean) && editForm.tags.length < 5) editForm.tags.push(clean)
  editTagInput.value = ''
}

function resetPublishForm() {
  form.title = ''
  form.description = ''
  form.category = ''
  form.culturalElement = ''
  form.style = ''
  form.tags = []
  form.isPublic = true
  form.allowDownload = false
  tagInput.value = ''
  clearSelectedFile()
}

function switchPublishMode(mode) {
  publishMode.value = mode
  setStatus('')
  if (mode === 'ai' && !aiHistoryLoaded.value) {
    loadAiHistory()
  }
}

function selectAiDraft(draft) {
  selectedGenerationId.value = draft.id
  if (!form.title.trim() && draft.prompt) {
    form.title = draft.prompt.slice(0, 24)
  }
  if (!form.description.trim() && draft.prompt) {
    form.description = draft.prompt.slice(0, 300)
  }
  if (!form.category) {
    form.category = '文化插画'
  }
}

async function loadAiHistory(force = false) {
  if (aiHistoryLoading.value || (aiHistoryLoaded.value && !force)) return
  aiHistoryLoading.value = true
  aiHistoryError.value = ''
  try {
    const result = await get('/ai/design/history', { pageNum: 1, pageSize: 24 })
    if (result.code !== 200) throw new Error(result.message || '创作记录加载失败')
    const data = result.data || {}
    aiHistoryLocal.value = Boolean(data.local)
    const records = Array.isArray(data.records) ? data.records : []
    aiDrafts.value = records
      .filter((item) => item.status === 'succeeded' && (item.url || item.imageUrl))
      .map((item) => ({
        id: Number(item.id),
        url: item.url || item.imageUrl,
        prompt: String(item.prompt || '').trim(),
        atlasItemId: item.atlasItemId || item.atlas_item_id || '',
        dateLabel: formatWorkDate(workTimestamp(item)),
      }))
    aiHistoryLoaded.value = true
    applyFromGenerationQuery()
  } catch (err) {
    aiHistoryError.value = err.message || '暂时无法加载 AI 创作记录'
  } finally {
    aiHistoryLoading.value = false
  }
}

function applyFromGenerationQuery() {
  const targetId = Number(route.query.fromGeneration)
  if (!Number.isSafeInteger(targetId) || targetId < 1) return
  const matched = aiDrafts.value.find((item) => item.id === targetId)
  if (matched) {
    selectAiDraft(matched)
  } else if (aiHistoryLoaded.value) {
    setStatus('未找到指定的 AI 画稿，可能已被清理，请从列表中选择其他画稿。', true)
  }
}

async function loadWorks() {
  loading.value = true
  loadError.value = ''
  const result = await get('/works/my', { pageSize: 100 })
  if (result.code === 200) {
    works.value = result.data?.records || []
    applyEditQuery()
  } else {
    works.value = []
    loadError.value = result.message || '作品加载失败'
  }
  loading.value = false
}

function applyEditQuery() {
  const targetId = Number(route.query.edit)
  if (!Number.isSafeInteger(targetId) || targetId < 1) return
  const found = normalizedWorks.value.find((item) => Number(item.id) === targetId)
  if (found) {
    openEditWork(found)
    router.replace({ path: '/works', query: { ...route.query, edit: undefined } })
  }
}

async function submitPublish() {
  if (busy.value) return
  if (document.activeElement?.classList?.contains('tag-input')) {
    addFormTag()
    return
  }
  const title = form.title.trim()
  if (!title) { setStatus('请填写作品名称', true); return }

  if (publishMode.value === 'ai') {
    await publishFromAi()
    return
  }

  if (!file.value) { setStatus('请选择要上传的图片', true); return }
  if (file.value.size > MAX_BYTES) { setStatus('图片不能超过 5 MB', true); return }

  busy.value = true
  setStatus('')
  let uploadedPath = ''
  try {
    const image = await upload('/works/upload', file.value)
    if (image.code !== 200 || !image.data?.path) throw new Error(image.message || '图片上传失败')
    uploadedPath = image.data.path

    const payload = {
      title,
      description: form.description.trim(),
      imagePath: uploadedPath,
      category: form.category || undefined,
      culturalElement: form.culturalElement.trim() || undefined,
      style: form.style.trim() || undefined,
      tags: [...form.tags],
      isPublic: form.isPublic,
      allowDownload: form.allowDownload,
    }
    const saved = await post('/works', payload)
    if (saved.code !== 200) throw new Error(saved.message || '作品保存失败')
    uploadedPath = ''
    resetPublishForm()
    setStatus('作品已保存')
    ElMessage.success('作品已成功发布')
    await loadWorks()
  } catch (err) {
    if (uploadedPath) {
      await del(`/works/upload?path=${encodeURIComponent(uploadedPath)}`).catch(() => {})
    }
    setStatus(err.message || '作品发布失败', true)
  } finally {
    busy.value = false
  }
}

async function publishFromAi() {
  const draft = selectedAiDraft.value
  if (!draft) { setStatus('请先选择一幅 AI 画稿', true); return }
  busy.value = true
  setStatus('')
  try {
    const payload = {
      generationId: draft.id,
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category || undefined,
      culturalElement: form.culturalElement.trim() || undefined,
      style: form.style.trim() || undefined,
      tags: [...form.tags],
      isPublic: form.isPublic,
      allowDownload: form.allowDownload,
      atlasItemId: draft.atlasItemId || undefined,
    }
    const saved = await post('/works/from-generation', payload)
    if (saved.code !== 200) throw new Error(saved.message || '引入发布失败')
    selectedGenerationId.value = null
    resetPublishForm()
    setStatus('AI 画稿已发布为作品')
    ElMessage.success('AI 画稿已发布为作品')
    if (route.query.fromGeneration) {
      router.replace({ path: '/works', query: { ...route.query, fromGeneration: undefined } })
    }
    await loadWorks()
  } catch (err) {
    setStatus(err.message || '引入发布失败', true)
  } finally {
    busy.value = false
  }
}

function resetListFilters() {
  statusFilter.value = 'all'
  categoryFilter.value = ''
  search.value = ''
}

function openEditWork(work) {
  editError.value = ''
  editTagInput.value = ''
  editForm.id = work.id
  editForm.title = work.title || ''
  editForm.description = work.description || ''
  editForm.category = work.category || ''
  editForm.culturalElement = work.culturalElement || ''
  editForm.style = work.style || ''
  editForm.tags = [...normalizeWorkTags(work.tags)]
  editForm.isPublic = isWorkPublic(work)
  editForm.allowDownload = Boolean(work.allowDownload)
  editDialogOpen.value = true
}

function openEditFromViewer(work) {
  viewingWork.value = null
  openEditWork(work)
}

async function saveEditWork() {
  if (editSaving.value) return
  if (!editForm.title.trim()) {
    editError.value = '作品名称不能为空'
    return
  }
  editSaving.value = true
  editError.value = ''
  try {
    const result = await put('/works', {
      id: editForm.id,
      title: editForm.title.trim(),
      description: editForm.description.trim(),
      category: editForm.category || '',
      culturalElement: editForm.culturalElement.trim(),
      style: editForm.style.trim(),
      tags: [...editForm.tags],
      isPublic: editForm.isPublic,
      allowDownload: editForm.allowDownload,
    })
    if (result.code !== 200) {
      editError.value = result.message || '作品修改失败'
      return
    }
    editDialogOpen.value = false
    ElMessage.success('作品信息已更新')
    await loadWorks()
  } catch {
    editError.value = '暂时无法保存修改，请稍后重试'
  } finally {
    editSaving.value = false
  }
}

async function toggleWorkVisibility(work) {
  if (busyIds.value.has(work.id)) return
  const nextPublic = !work._isPublic
  const nextSet = new Set(busyIds.value)
  nextSet.add(work.id)
  busyIds.value = nextSet
  try {
    const result = await put('/works', { id: work.id, isPublic: nextPublic })
    if (result.code !== 200) {
      ElMessage.error(result.message || '可见性更新失败')
      return
    }
    const raw = works.value.find((item) => item.id === work.id)
    if (raw) raw.isPublic = nextPublic
    ElMessage.success(nextPublic ? '已公开发布到社区图库' : '已设为仅自己可见')
  } catch {
    ElMessage.error('网络异常，请稍后重试')
  } finally {
    const cleared = new Set(busyIds.value)
    cleared.delete(work.id)
    busyIds.value = cleared
  }
}

async function confirmDeleteWork(work) {
  if (busyIds.value.has(work.id)) return
  try {
    await ElMessageBox.confirm(
      `确认删除作品「${work.title}」吗？删除后将无法恢复，且会清理未被引用的存储图片。`,
      '确认删除作品',
      {
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
  } catch {
    return
  }
  const nextSet = new Set(busyIds.value)
  nextSet.add(work.id)
  busyIds.value = nextSet
  try {
    const result = await del(`/works/${work.id}`)
    if (result.code !== 200) {
      ElMessage.error(result.message || '删除失败')
      return
    }
    works.value = works.value.filter((item) => item.id !== work.id)
    if (viewingWork.value?.id === work.id) viewingWork.value = null
    ElMessage.success('作品已删除')
  } catch {
    ElMessage.error('暂时无法删除，请稍后重试')
  } finally {
    const cleared = new Set(busyIds.value)
    cleared.delete(work.id)
    busyIds.value = cleared
  }
}

async function copyGalleryLink(work) {
  const url = `${window.location.origin}/gallery?id=${work.id}`
  const ok = await copyTextToClipboard(url)
  if (ok) ElMessage.success('社区图库作品链接已复制')
  else ElMessage.info(`请手动复制：${url}`)
}

watch(() => route.query.fromGeneration, (val) => {
  if (!loggedIn.value || !val) return
  publishMode.value = 'ai'
  if (aiHistoryLoaded.value) applyFromGenerationQuery()
  else loadAiHistory()
})

onMounted(() => {
  if (!loggedIn.value) return
  loadWorks()
  if (route.query.fromGeneration || route.query.mode === 'ai') {
    publishMode.value = 'ai'
    loadAiHistory()
  }
})

onBeforeUnmount(() => {
  if (preview.value) URL.revokeObjectURL(preview.value)
})
</script>

<style scoped>
.works-page {
  min-height: 100svh;
  padding: calc(var(--brand-nav-height) + var(--sp-8)) var(--brand-gutter) var(--sp-16);
  background: var(--surface-paper-warm) url('/paper-grain.svg');
  color: var(--ink-primary);
  font-family: var(--brand-sans);
}
.works-shell {
  max-width: var(--container-std);
  margin: 0 auto;
}
.page-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--sp-4);
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: var(--sp-6);
  margin-bottom: var(--sp-8);
}
.page-header h1 {
  font: 400 clamp(34px, 4.2vw, 50px)/1.18 var(--brand-display);
  letter-spacing: 0.04em;
  margin: 0 0 var(--sp-2);
}
.page-header > div > span { color: var(--ink-muted); font-size: 14px; line-height: 1.75; }
.header-links { display: flex; flex-wrap: wrap; gap: var(--sp-3); }
.header-links a { text-decoration: none; }

h2, h3 { font-family: var(--brand-serif); font-weight: 600; }

.notice {
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  padding: clamp(32px, 5vw, 64px) var(--sp-6);
  text-align: center;
}
.notice h2 { margin: 0 0 var(--sp-6); font-size: 24px; }

/* Workbench */
.workbench {
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  padding: var(--sp-6);
}
.workbench-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--sp-4);
  padding-bottom: var(--sp-4);
  margin-bottom: var(--sp-6);
  border-bottom: 1px solid var(--border-subtle);
}
.workbench-top h2 { margin: 0 0 var(--sp-1); font-size: 24px; }
.workbench-sub { margin: 0; font-size: 13px; color: var(--ink-muted); line-height: 1.65; }

.mode-tabs {
  display: inline-flex;
  border: 1px solid var(--border-control);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  overflow: hidden;
}
.mode-tab {
  min-height: 40px;
  padding: 0 var(--sp-4);
  border: 0;
  border-right: 1px solid var(--border-subtle);
  background: transparent;
  color: var(--ink-secondary);
  font-size: 13px;
  cursor: pointer;
}
.mode-tab:last-child { border-right: 0; }
.mode-tab.is-active {
  background: var(--brand-deep-green);
  color: var(--surface-overlay);
  font-weight: 500;
}

.workbench-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(280px, 0.95fr);
  gap: var(--sp-8);
  align-items: start;
}
.workbench-form,
.edit-form { display: grid; gap: var(--sp-4); min-width: 0; }
.field-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-4); }
.field-group { display: grid; gap: var(--sp-2); min-width: 0; }
.field-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  font-size: 13px;
  color: var(--ink-secondary);
  font-weight: 500;
}
.field-label em { color: var(--brand-red); font-style: normal; margin-left: 2px; }
.field-label small { font-weight: 400; color: var(--ink-muted); font-variant-numeric: tabular-nums; margin-left: auto; }
.ui-select {
  background-color: var(--surface-card);
  cursor: pointer;
}

/* Dropzone */
.dropzone {
  border: 1px dashed var(--border-control);
  border-radius: var(--radius-md);
  background: var(--surface-card);
  padding: var(--sp-6);
  text-align: center;
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.dropzone:hover,
.dropzone.is-dragover { border-color: var(--brand-red); background: var(--surface-overlay); }
.dropzone.has-file { text-align: left; padding: var(--sp-4); border-style: solid; border-color: var(--border-subtle); }
.sr-input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.dropzone__title { margin: 0 0 var(--sp-1); font: 500 15px/1.5 var(--brand-serif); color: var(--ink-primary); }
.dropzone__hint { margin: 0; font-size: 12px; color: var(--ink-muted); }

.file-picked { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: var(--sp-4); align-items: center; }
.file-picked__thumb {
  width: 112px;
  height: 84px;
  object-fit: contain;
  background: var(--surface-inset);
  border: 1px solid var(--border-subtle);
  display: block;
}
.file-picked__meta { min-width: 0; }
.file-picked__name { display: block; font-size: 14px; color: var(--ink-primary); overflow-wrap: anywhere; }
.file-picked__stats { display: flex; flex-wrap: wrap; gap: var(--sp-3); margin: var(--sp-1) 0 var(--sp-2); font-size: 12px; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.file-picked__actions { display: flex; flex-wrap: wrap; gap: var(--sp-2); }

/* AI Picker */
.ai-picker-head { display: flex; justify-content: space-between; align-items: center; }
.picker-state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  padding: var(--sp-4);
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  font-size: 13px;
  color: var(--ink-muted);
}
.picker-state--error { color: var(--state-danger); }
.ai-picker-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-3);
  max-height: 320px;
  overflow-y: auto;
  padding: var(--sp-2);
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
}
.ai-option {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-subtle);
  background: var(--surface-overlay);
  padding: 0;
  text-align: left;
  cursor: pointer;
  min-width: 0;
}
.ai-option:hover { border-color: var(--brand-red); }
.ai-option.is-selected { border-color: var(--brand-red); outline: 2px solid var(--brand-red); outline-offset: -2px; }
.ai-option__img { aspect-ratio: 4 / 3; background: var(--surface-inset); overflow: hidden; display: grid; place-items: center; }
.ai-option__img img { width: 100%; height: 100%; object-fit: contain; display: block; }
.ai-option__copy { padding: var(--sp-2); display: grid; gap: var(--sp-1); }
.ai-option__copy p {
  margin: 0;
  font-size: 12px;
  color: var(--ink-secondary);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ai-option__copy small { font-size: 11px; color: var(--ink-muted); font-variant-numeric: tabular-nums; }

/* Presets & Tags */
.preset-strip {
  display: grid;
  gap: var(--sp-2);
  padding: var(--sp-3) var(--sp-4);
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
}
.preset-line { display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--sp-2); }
.preset-label { font-size: 12px; color: var(--ink-muted); padding-top: 4px; white-space: nowrap; }
.chip-wrap { display: flex; flex-wrap: wrap; gap: var(--sp-1); flex: 1; min-width: 0; }
.chip-btn {
  padding: 3px var(--sp-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  color: var(--ink-secondary);
  font-size: 12px;
  cursor: pointer;
}
.chip-btn:hover:not(:disabled) { border-color: var(--brand-red); color: var(--brand-red); }
.chip-btn.is-active {
  background: var(--brand-jade);
  border-color: var(--brand-deep-green);
  color: var(--brand-deep-green);
  font-weight: 500;
}
.chip-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.tag-editor {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-2) var(--sp-3);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-md);
  background: var(--surface-card);
  min-height: 44px;
}
.selected-tag {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-1);
  padding: 3px var(--sp-2);
  background: var(--surface-inset);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  font-size: 12px;
  color: var(--ink-primary);
}
.selected-tag button {
  border: 0;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
  padding: 0 2px;
  line-height: 1;
}
.selected-tag button:hover { color: var(--brand-red); }
.tag-input {
  flex: 1;
  min-width: 140px;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--ink-primary);
}

/* Toggles */
.toggle-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-4); }
.toggle-box {
  margin: 0;
  padding: var(--sp-3);
  border: 1px solid var(--border-subtle);
  background: var(--surface-card);
}
.toggle-box legend { font-size: 12px; color: var(--ink-muted); padding: 0 var(--sp-1); }
.segment-group { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-2); }
.segment-btn {
  min-height: 36px;
  padding: 4px var(--sp-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  color: var(--ink-secondary);
  font-size: 12px;
  cursor: pointer;
}
.segment-btn[aria-pressed='true'] {
  border-color: var(--brand-red);
  background: color-mix(in srgb, var(--brand-red) 8%, var(--surface-card));
  color: var(--brand-red);
  font-weight: 500;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  padding-top: var(--sp-2);
}
.status-text { font-size: 13px; color: var(--state-success); }
.status-text.is-error { color: var(--state-danger); }

/* Right Live Preview */
.preview-column { min-width: 0; }
.preview-sticky { position: sticky; top: calc(var(--brand-nav-height) + var(--sp-4)); }
.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: var(--sp-2);
  font-size: 12px;
  color: var(--ink-muted);
}
.gallery-preview-card {
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  overflow: hidden;
}
.preview-media {
  aspect-ratio: 4 / 3;
  background: var(--surface-inset);
  display: grid;
  place-items: center;
  overflow: hidden;
  padding: var(--sp-2);
}
.preview-media img { width: 100%; height: 100%; object-fit: contain; display: block; }
.preview-placeholder { font: 400 13px/1.6 var(--brand-serif); color: var(--ink-muted); text-align: center; padding: var(--sp-4); }
.preview-body { padding: var(--sp-4); display: grid; gap: var(--sp-2); }
.preview-badges { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-1); }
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
.vis-badge--private { background: var(--surface-inset); color: var(--ink-secondary); }
.cat-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background: var(--surface-overlay);
  color: var(--brand-deep-green);
  font-size: 11px;
}
.preview-eyebrow { margin: 0; font-size: 12px; color: var(--brand-deep-green); }
.preview-body h3 { margin: 0; font-size: 18px; line-height: 1.4; overflow-wrap: anywhere; }
.preview-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.preview-tags { display: flex; flex-wrap: wrap; gap: var(--sp-1); }
.mini-tag {
  font-size: 11px;
  color: var(--ink-secondary);
  background: var(--surface-inset);
  padding: 2px 6px;
  border-radius: var(--radius-sm);
}
.preview-author {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding-top: var(--sp-3);
  margin-top: var(--sp-1);
  border-top: 1px solid var(--border-subtle);
  font-size: 12px;
  color: var(--ink-secondary);
}
.preview-author small { margin-left: auto; color: var(--ink-muted); }
.preview-avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--brand-jade);
  color: var(--brand-deep-green);
  display: grid;
  place-items: center;
  font: 500 12px var(--brand-serif);
}

/* Saved Works Manager */
.gallery { margin-top: var(--sp-12); }
.gallery-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--sp-4);
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: var(--sp-4);
}
.gallery-heading h2 { margin: 0 0 var(--sp-1); font-size: 26px; }
.gallery-count { font-size: 12px; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.gallery-controls { display: flex; flex-wrap: wrap; gap: var(--sp-2); align-items: center; }
.control-select { width: auto; min-width: 124px; height: 40px; font-size: 13px; }
.control-search { width: 240px; height: 40px; font-size: 13px; }

.status-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2) var(--sp-6);
  margin-top: var(--sp-4);
  border-bottom: 1px solid var(--border-subtle);
}
.status-tabs button {
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  padding: 0 0 var(--sp-3);
  color: var(--ink-muted);
  font-size: 13px;
  cursor: pointer;
}
.status-tabs button[aria-pressed='true'] { color: var(--brand-red); border-bottom-color: var(--brand-red); font-weight: 500; }
.status-tabs span { font: 400 12px Georgia, serif; font-variant-numeric: tabular-nums; margin-left: var(--sp-2); }

.list-state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-8) 0;
  color: var(--ink-muted);
  font-size: 14px;
}
.list-state--error { color: var(--state-danger); }

.work-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-6);
  margin-top: var(--sp-6);
}
.work-card {
  display: flex;
  flex-direction: column;
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  overflow-wrap: anywhere;
  min-width: 0;
}
.work-card__media {
  border: 0;
  padding: var(--sp-2);
  background: var(--surface-inset);
  aspect-ratio: 3 / 2;
  width: 100%;
  display: grid;
  place-items: center;
  overflow: hidden;
  cursor: pointer;
}
.work-card__media img { width: 100%; height: 100%; object-fit: contain; display: block; }
.work-card__body { padding: var(--sp-4); display: flex; flex-direction: column; gap: var(--sp-2); flex: 1; }
.work-card h3 { margin: 0; font-size: 18px; line-height: 1.4; }
.work-card__meta { margin: 0; font-size: 12px; color: var(--brand-deep-green); }
.work-card__desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--ink-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}
.work-card__stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
  margin: 0;
  font-size: 12px;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}
.work-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  padding-top: var(--sp-3);
  border-top: 1px solid var(--border-subtle);
}
.mini-action {
  padding: 4px var(--sp-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  color: var(--ink-primary);
  font-size: 12px;
  cursor: pointer;
}
.mini-action:hover:not(:disabled) { border-color: var(--brand-red); color: var(--brand-red); }
.mini-action--danger { color: var(--state-danger); border-color: color-mix(in srgb, var(--state-danger) 40%, var(--border-subtle)); }
.mini-action--danger:hover:not(:disabled) { border-color: var(--state-danger); }
.mini-action:disabled { opacity: 0.5; cursor: not-allowed; }

/* Dialogs */
.dialog-inline-error {
  margin: 0 0 var(--sp-4);
  padding: var(--sp-3) var(--sp-4);
  background: color-mix(in srgb, var(--state-danger) 8%, var(--surface-overlay));
  border: 1px solid color-mix(in srgb, var(--state-danger) 40%, var(--border-subtle));
  color: var(--state-danger);
  font-size: 13px;
}
.dialog-footer { display: flex; justify-content: flex-end; gap: var(--sp-3); align-items: center; }
.view-modal { display: grid; gap: var(--sp-4); }
.view-modal__img { background: var(--surface-inset); padding: var(--sp-2); display: grid; place-items: center; }
.view-modal__img img { max-width: 100%; max-height: 460px; object-fit: contain; display: block; }
.view-modal__desc { margin: 0; font-size: 14px; line-height: 1.8; color: var(--ink-secondary); white-space: pre-wrap; }
.view-modal__actions { display: flex; flex-wrap: wrap; gap: var(--sp-3); padding-top: var(--sp-3); border-top: 1px solid var(--border-subtle); }
.view-modal__actions a { text-decoration: none; }

@media (max-width: 1023px) {
  .workbench-grid { grid-template-columns: 1fr; }
  .preview-sticky { position: static; }
  .work-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 767px) {
  .works-page { padding-top: calc(var(--brand-nav-height) + var(--sp-6)); }
  .workbench { padding: var(--sp-4); }
  .field-row,
  .toggle-grid { grid-template-columns: 1fr; }
  .ai-picker-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .file-picked { grid-template-columns: 1fr; }
  .work-grid { grid-template-columns: 1fr; }
  .gallery-controls { width: 100%; }
  .control-select,
  .control-search { flex: 1; width: 100%; }
}
</style>
