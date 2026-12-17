try{document.documentElement.classList.add('js');}catch(_){ }
/**
 * Jian.js - 轻量级前端工具库
 * 包含表格渲染和消息提示功能
 */

(() => {
    /**
     * DOM 选择器函数 $
     * @param {string|object} query - CSS 选择器字符串或 DOM 元素对象
     * @returns {Element|Element[]|undefined} - 如果找到单个元素返回元素，多个元素返回数组，未找到返回 undefined
     *
     * 使用示例:
     * $('#myId') - 通过 ID 选择
     * $('.class') - 通过类名选择
     * $('tag') - 通过标签名选择
     * $('#id .class') - 复合选择器
     */
    window.$ = ((query) => {
        let elem = undefined;
        switch (typeof query) {
            case "string":
                // 字符串：作为 CSS 选择器查询
                elem = document.querySelectorAll(query)
                if (!elem || elem.length == 0) return undefined;
                if (elem.length == 1) return elem[0];
                break;
            case "object":
                // 对象：直接使用（假设是 DOM 元素）
                elem = query
                break;
        }
        return elem
    });

    /**
     * Table 类 - 表格渲染组件
     * 支持工具栏、分页、数据映射、远程数据加载
     *
     * 使用示例:
     * // 本地数据
     * const table = new Jian.Table('#table-container', {
     *     data: [...],
     *     columns: [...],
     *     toolbar: { search: { placeholder: '搜索...' }, buttons: [{ text: '新增', style: 'bg-blue', action: 'add' }] },
     *     pagination: { pageSize: 10, pageSizeOptions: [10, 20, 50] }
     * });
     *
     * // 远程数据
     * const table = new Jian.Table('#table-container', {
     *     url: '/api/users',
     *     dataPath: 'data.list',           // 数据路径，支持点号分隔
     *     totalPath: 'data.total',         // 总数路径
     *     headers: { Authorization: 'Bearer xxx' },
     *     method: 'POST',
     *     params: { status: 1 },           // 额外参数
     *     pagination: { pageSize: 10 },
     *     columns: [...]
     * });
     *
     * // 元组映射模式
     * const table2 = new Jian.Table('#table2', {
     *     data: [['Alice', 25, '女'], ['Bob', 30, '男']],
     *     columns: ['姓名', '年龄', '性别']
     * });
     */
    class Table {
        /**
         * 构造函数
         * @param {string|Element} query - 容器元素的选择器或元素本身
         * @param {Object} options - 配置选项
         */
        constructor(query, options = {}) {
            this._query = query;
            this._container = (typeof query == "object") ? query : window.$(query);
            this._options = Object.assign({
                data: [],           // 原始数据
                columns: [],        // 列配置
                headerMap: null,    // 旧版兼容：列标题映射
                align: null,        // 旧版兼容：列对齐方式
                escapeHtml: true,   // 是否转义 HTML
                // 远程数据配置
                url: null,          // 远程数据 URL
                method: 'GET',      // 请求方法
                headers: {},        // 请求头
                params: {},         // 额外请求参数
                dataPath: null,     // 数据路径，如 'data.list'
                totalPath: null,    // 总数路径，如 'data.total'
                // 工具栏配置
                toolbar: null,      // { search: {placeholder}, buttons: [{text, style, action}] }
                // 分页配置
                pagination: null,   // { pageSize: 10, pageSizeOptions: [10,20,50] }
                // 回调
                onAction: null,     // 工具栏按钮点击回调
                onRowClick: null,   // 行点击回调
                onSearch: null,     // 搜索回调
                onLoad: null,       // 数据加载完成回调
                onError: null       // 加载错误回调
            }, options);

            this._currentPage = 1;
            this._pageSize = this._options.pagination ? (this._options.pagination.pageSize || 10) : 10;
            this._searchKeyword = '';
            this._filteredData = [];
            this._tableEl = null;
            this._loading = false;
            this._total = 0;
            this._scrollBound = false;

            // 旧版兼容：转换 headerMap 到 columns
            if (this._options.headerMap && !this._options.columns.length) {
                this._convertLegacyOptions();
            }

            // 初始化
            this._init();
        }

        /**
         * 旧版兼容：转换 headerMap 到 columns
         */
        _convertLegacyOptions() {
            const headerMap = this._options.headerMap;
            const align = this._options.align || {};

            // 从数据中获取列
            if (this._options.data.length > 0) {
                const first = this._options.data[0];
                if (first && typeof first === 'object' && !Array.isArray(first)) {
                    this._options.columns = Object.keys(first).map(key => {
                        const header = headerMap[key];
                        let title = key;
                        let colAlign = align[key] || 'left';
                        let width = null;

                        if (typeof header === 'string') {
                            title = header;
                        } else if (header && typeof header === 'object') {
                            title = header.title || key;
                            colAlign = header.align || align[key] || 'left';
                            width = header.width || null;
                        }

                        return { key, title, align: colAlign, width };
                    });
                }
            }
        }

        /**
         * 初始化
         */
        _init() {
            if (!this._container) {
                console.error('[Table] Element not found:', this._query);
                return;
            }

            // 创建表格结构
            this._createStructure();

            // 如果有远程 URL，先加载数据
            if (this._options.url) {
                this._fetchData();
            } else {
                // 本地数据
                this._filterData();
                this.render();
            }
        }

        /**
         * 获取嵌套路径的值
         * @param {Object} obj - 对象
         * @param {string} path - 路径，如 'data.list' 或 'data.items[0].name'
         * @returns {*} 路径对应的值
         */
        _getNestedValue(obj, path) {
            if (!obj || !path) return obj;

            const keys = path.replace(/\[(\d+)\]/g, '.$1').split('.');
            let current = obj;

            for (const key of keys) {
                if (current === null || current === undefined) return undefined;
                current = current[key];
            }

            return current;
        }

        /**
         * 从远程获取数据
         * @param {Object} extraParams - 额外参数（如分页、搜索）
         * @param {boolean} append - 滚动翻页时追加数据
         */
        async _fetchData(extraParams = {}, append = false) {
            if (!this._options.url) return;

            this._loading = true;
            this.render();

            try {
                const { url, method, headers, params, pagination, dataPath, totalPath } = this._options;

                // 构建请求参数
                const body = Object.assign({}, params, extraParams);

                // 分页参数
                if (pagination) {
                    body.page = this._currentPage;
                    body.pageSize = this._pageSize;
                }

                // 搜索参数
                if (this._searchKeyword) {
                    body.keyword = this._searchKeyword;
                }

                const options = {
                    method: method.toUpperCase(),
                    headers: Object.assign({
                        'Content-Type': 'application/json'
                    }, headers)
                };

                // GET 请求用 query string，POST 等用 body
                let requestUrl = url;
                if (options.method === 'GET') {
                    const query = Object.entries(body)
                        .filter(([, v]) => v !== undefined && v !== null)
                        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
                        .join('&');
                    if (query) requestUrl += (url.includes('?') ? '&' : '?') + query;
                } else {
                    options.body = JSON.stringify(body);
                }

                const response = await fetch(requestUrl, options);

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const result = await response.json();

                // 提取数据和总数
                let data = dataPath ? this._getNestedValue(result, dataPath) : result;
                let total = totalPath ? this._getNestedValue(result, totalPath) : undefined;

                // 确保 data 是数组
                if (!Array.isArray(data)) {
                    data = data ? [data] : [];
                }

                // 如果没有指定 totalPath，使用数据长度
                if (total === undefined) {
                    total = data.length;
                }

                this._total = total;
                if (append && this._isScrollPagination()) {
                    this._options.data = (this._options.data || []).concat(data);
                    this._filteredData = this._options.data;
                } else {
                    this._options.data = data;
                    this._filteredData = data;
                }

                this._loading = false;
                this.render();

                // 触发加载完成回调
                if (typeof this._options.onLoad === 'function') {
                    this._options.onLoad(data, total, result);
                }
            } catch (error) {
                this._loading = false;
                this.render();

                console.error('[Table] Fetch error:', error);

                // 触发错误回调
                if (typeof this._options.onError === 'function') {
                    this._options.onError(error);
                } else {
                    this._handleError(error);
                }
            }
        }

        _isScrollPagination() {
            const p = this._options.pagination;
            return !!(p && (p.mode === 'scroll' || p.type === 'scroll' || p.scroll === true));
        }

        /**
         * 创建表格结构
         */
        _createStructure() {
            // 如果容器不是 TABLE，创建完整结构
            if (this._container.tagName !== 'TABLE') {
                this._container.innerHTML = '';
                this._container.classList.add('table-container');

                // 工具栏
                if (this._options.toolbar) {
                    const toolbar = document.createElement('div');
                    toolbar.className = 'table-toolbar';
                    this._container.appendChild(toolbar);
                }

                // 表格（始终包一层滚动容器，保证横向/纵向滚动）
                const wrap = document.createElement('div');
                wrap.className = 'table-scroll-wrap';
                if (this._isScrollPagination()) {
                    const maxH = (this._options.pagination && this._options.pagination.maxHeight) ? this._options.pagination.maxHeight : '420px';
                    wrap.style.cssText = `overflow:auto;max-height:${maxH};`;
                } else {
                    wrap.style.cssText = 'overflow-x:auto;overflow-y:hidden;';
                }
                this._tableEl = document.createElement('table');
                this._tableEl.className = 'table';
                wrap.appendChild(this._tableEl);
                this._container.appendChild(wrap);
                this._scrollWrap = wrap;

                // 分页/状态
                if (this._options.pagination) {
                    const pagination = document.createElement('div');
                    pagination.className = 'table-pagination';
                    this._container.appendChild(pagination);
                }
            } else {
                this._tableEl = this._container;
                if (this._isScrollPagination() && this._tableEl.parentElement) {
                    this._scrollWrap = this._tableEl.parentElement;
                }
            }
        }

        /**
         * 过滤数据（搜索）
         */
        _filterData() {
            const keyword = this._searchKeyword.toLowerCase();
            const data = this._options.data || [];

            if (!keyword) {
                this._filteredData = data;
                return;
            }

            this._filteredData = data.filter(row => {
                if (Array.isArray(row)) {
                    return row.some(cell => String(cell).toLowerCase().includes(keyword));
                }
                return Object.values(row).some(cell => String(cell).toLowerCase().includes(keyword));
            });
        }

        /**
         * 获取当前页数据
         */
        _getPageData() {
            const data = this._filteredData;
            if (!this._options.pagination) return data;

            if (this._isScrollPagination()) {
                // 滚动翻页：展示从第1页到当前页的累计数据
                const end = this._currentPage * this._pageSize;
                return data.slice(0, end);
            }

            const start = (this._currentPage - 1) * this._pageSize;
            return data.slice(start, start + this._pageSize);
        }

        /**
         * HTML 转义
         */
        _sanitize(v) {
            if (!this._options.escapeHtml) return v;
            if (v === null || v === undefined) return '';
            return String(v)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        /**
         * 获取列配置
         */
        _getColumns() {
            if (this._options.columns.length > 0) {
                return this._options.columns;
            }

            // 从数据自动生成列
            const data = this._options.data;
            if (data.length === 0) return [];

            const first = data[0];
            if (Array.isArray(first)) {
                // 元组模式
                return first.map((_, i) => ({
                    key: i,
                    title: `列${i + 1}`,
                    align: 'left'
                }));
            }

            // 对象模式
            return Object.keys(first).map(key => ({
                key,
                title: key,
                align: 'left'
            }));
        }

        /**
         * 获取列标题
         */
        _getTitle(col, index) {
            if (typeof col === 'string') return col;
            if (col.title) return col.title;
            if (col.key !== undefined) return String(col.key);
            return `列${index + 1}`;
        }

        /**
         * 获取列对齐
         */
        _getAlign(col) {
            if (typeof col === 'string') return 'left';
            if (col.align) return col.align;
            const title = (typeof col.title === 'string' ? col.title : '').trim();
            const key = (typeof col.key === 'string' ? col.key : '').toLowerCase();
            if (title === '操作' || title === '操作列' || title.toLowerCase() === 'actions' || title.toLowerCase() === 'action') return 'center';
            if (key === 'action' || key === 'actions') return 'center';
            return 'left';
        }

        /**
         * 获取列宽
         */
        _getWidth(col) {
            if (typeof col === 'string') return null;
            return col.width || null;
        }

        /**
         * 渲染工具栏
         */
        _renderToolbar() {
            const container = this._container;
            const toolbarEl = container.querySelector('.table-toolbar');
            if (!toolbarEl || !this._options.toolbar) return;

            const { search, buttons } = this._options.toolbar;
            let html = '<div class="toolbar">';

            html += '<div class="toolbar-spacer"></div>';

            // 搜索框（默认右侧）
            if (search) {
                html += `<input type="text" class="input table-search" placeholder="${search.placeholder || '搜索...'}" value="${this._searchKeyword}">`;
            }

            // 按钮
            if (buttons && buttons.length > 0) {
                buttons.forEach(btn => {
                    html += `<button class="btn ${btn.style || ''}" data-action="${btn.action || ''}">${btn.text || '按钮'}</button>`;
                });
            }

            html += '</div>';
            toolbarEl.innerHTML = html;

            // 绑定搜索事件
            if (search) {
                const searchInput = toolbarEl.querySelector('.table-search');
                searchInput.addEventListener('input', (e) => {
                    this._searchKeyword = e.target.value;
                    this._currentPage = 1;
                    this._filterData();
                    this.render();
                    if (typeof this._options.onSearch === 'function') {
                        this._options.onSearch(this._searchKeyword);
                    }
                });
            }

            // 绑定按钮事件
            if (buttons) {
                toolbarEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('[data-action]');
                    if (!btn) return;
                    const action = btn.dataset.action;
                    if (typeof this._options.onAction === 'function') {
                        this._options.onAction(action, this.getData());
                    }
                });
            }
        }

        /**
         * 渲染表格
         */
        _renderTable() {
            if (!this._tableEl) return;

            const columns = this._getColumns();
            const pageData = this._getPageData();

            // 加载中状态
            if (this._loading) {
                this._tableEl.innerHTML = `
                    <tbody>
                        <tr>
                            <td colspan="${columns.length || 1}" class="text-center" style="padding:2rem">
                                <span class="text-gray">加载中...</span>
                            </td>
                        </tr>
                    </tbody>`;
                return;
            }

            if (columns.length === 0) {
                this._tableEl.innerHTML = '';
                return;
            }

            let html = '<thead><tr>';

            // 表头
            columns.forEach((col, i) => {
                const align = this._getAlign(col);
                const width = this._getWidth(col);
                const title = this._getTitle(col, i);
                const style = width ? ` style="width:${width}"` : '';
                html += `<th class="text-${align}"${style}>${this._sanitize(title)}</th>`;
            });

            html += '</tr></thead><tbody>';

            // 表体
            if (pageData.length === 0) {
                html += `<tr><td colspan="${columns.length}" class="text-center text-gray" style="padding:2rem">暂无数据</td></tr>`;
            } else {
                pageData.forEach((row, rowIndex) => {
                    html += `<tr data-index="${rowIndex}">`;

                    columns.forEach((col, colIndex) => {
                        const align = this._getAlign(col);
                        let value;

                        if (Array.isArray(row)) {
                            value = row[col.key !== undefined ? col.key : colIndex];
                        } else if (typeof col.key === 'string' && col.key.includes('.')) {
                            // 支持点号路径，如 'company.name'
                            value = this._getNestedValue(row, col.key);
                        } else {
                            value = row[col.key];
                        }

                        // 支持自定义渲染
                        if (col.render) {
                            html += `<td class="text-${align}">${col.render(value, row, rowIndex)}</td>`;
                        } else {
                            html += `<td class="text-${align}">${this._sanitize(value)}</td>`;
                        }
                    });

                    html += '</tr>';
                });
            }

            html += '</tbody>';
            this._tableEl.innerHTML = html;

            // 绑定行点击事件
            if (typeof this._options.onRowClick === 'function') {
                this._tableEl.querySelectorAll('tbody tr[data-index]').forEach(tr => {
                    tr.addEventListener('click', () => {
                        const index = parseInt(tr.dataset.index);
                        this._options.onRowClick(pageData[index], index);
                    });
                });
            }
        }

        /**
         * 渲染分页
         */
        _renderPagination() {
            const container = this._container;
            const paginationEl = container.querySelector('.table-pagination');
            if (!paginationEl || !this._options.pagination) return;

            // 远程数据用 this._total，本地数据用 this._filteredData.length
            const total = this._options.url ? this._total : this._filteredData.length;
            const totalPages = Math.max(1, Math.ceil(total / this._pageSize));

            // 滚动翻页模式
            if (this._isScrollPagination()) {
                const loaded = Math.min(this._currentPage * this._pageSize, total);
                const hasMore = loaded < total;
                paginationEl.innerHTML = `<div class="flex justify-between items-center text-sm text-gray">
                    <span>${hasMore ? '向下滚动加载更多' : '已全部加载'}</span>
                    <span>${loaded} / ${total}</span>
                </div>`;
                // 绑定滚动监听（只绑定一次）
                const wrap = this._scrollWrap || this._tableEl?.parentElement;
                if (wrap && !this._scrollBound) {
                    this._scrollBound = true;
                    wrap.addEventListener('scroll', () => {
                        if (!this._isScrollPagination() || this._loading) return;
                        const t = this._options.url ? this._total : this._filteredData.length;
                        const tp = Math.max(1, Math.ceil(t / this._pageSize));
                        if (this._currentPage >= tp) return;
                        const nearBottom = wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 20;
                        if (nearBottom) {
                            this._currentPage += 1;
                            if (this._options.url) {
                                this._fetchData(true);
                            } else {
                                this.render();
                            }
                        }
                    });
                }
                return;
            }

            if (totalPages <= 1) {
                paginationEl.innerHTML = '';
                return;
            }

            const { pageSizeOptions } = this._options.pagination;
            let html = '<div class="flex justify-between items-center">';

            // 信息
            html += `<span class="text-gray text-sm">共 ${total} 条</span>`;

            // 分页大小选择
            if (pageSizeOptions && pageSizeOptions.length > 0) {
                html += '<div class="flex items-center gap8">';
                html += `<select class="select table-page-size" style="width:auto">`;
                pageSizeOptions.forEach(size => {
                    html += `<option value="${size}" ${size === this._pageSize ? 'selected' : ''}>${size} 条/页</option>`;
                });
                html += '</select>';
                html += '</div>';
            }

            // 页码
            html += '<div class="pagination">';

            // 上一页
            html += `<a href="javascript:void(0)" class="page-link ${this._currentPage === 1 ? 'disabled' : ''}" data-page="prev">‹</a>`;

            // 页码
            for (let i = 1; i <= totalPages; i++) {
                if (i === 1 || i === totalPages || (i >= this._currentPage - 2 && i <= this._currentPage + 2)) {
                    html += `<a href="javascript:void(0)" class="page-link ${i === this._currentPage ? 'active' : ''}" data-page="${i}">${i}</a>`;
                } else if (i === this._currentPage - 3 || i === this._currentPage + 3) {
                    html += '<span class="page-link disabled">...</span>';
                }
            }

            // 下一页
            html += `<a href="javascript:void(0)" class="page-link ${this._currentPage === totalPages ? 'disabled' : ''}" data-page="next">›</a>`;

            html += '</div></div>';
            paginationEl.innerHTML = html;

            // 绑定事件
            paginationEl.addEventListener('click', (e) => {
                const link = e.target.closest('[data-page]');
                if (!link || link.classList.contains('disabled')) return;

                const page = link.dataset.page;
                if (page === 'prev') {
                    this.goToPage(this._currentPage - 1);
                } else if (page === 'next') {
                    this.goToPage(this._currentPage + 1);
                } else {
                    this.goToPage(parseInt(page));
                }
            });

            // 分页大小变化
            const sizeSelect = paginationEl.querySelector('.table-page-size');
            if (sizeSelect) {
                sizeSelect.addEventListener('change', (e) => {
                    this._pageSize = parseInt(e.target.value);
                    this._currentPage = 1;
                    if (this._options.url) {
                        this._fetchData();
                    } else {
                        this.render();
                    }
                });
            }
        }

        /**
         * 渲染表格
         */
        render() {
            this._renderToolbar();
            this._renderTable();
            this._renderPagination();
        }

        /**
         * 获取数据
         * @returns {Array} 当前页数据
         */
        getData() {
            return this._getPageData();
        }

        /**
         * 获取所有数据
         * @returns {Array} 所有数据
         */
        getAllData() {
            return this._options.data || [];
        }

        /**
         * 设置数据
         * @param {Array} data - 新数据
         */
        setData(data) {
            this._options.data = data || [];
            this._currentPage = 1;
            this._filterData();
            this.render();
        }

        /**
         * 设置分页
         * @param {Object} opts - { page, pageSize }
         */
        setPage(opts) {
            if (opts.page) this._currentPage = opts.page;
            if (opts.pageSize) this._pageSize = opts.pageSize;
            this.render();
        }

        /**
         * 跳转到指定页
         * @param {number} page - 页码
         */
        goToPage(page) {
            const total = this._options.url ? this._total : this._filteredData.length;
            const totalPages = Math.ceil(total / this._pageSize);
            this._currentPage = Math.max(1, Math.min(page, totalPages));

            if (this._options.url) {
                this._fetchData();
            } else {
                this.render();
            }
        }

        /**
         * 搜索
         * @param {string} keyword - 关键词
         */
        search(keyword) {
            this._searchKeyword = keyword;
            this._currentPage = 1;

            if (this._options.url) {
                this._fetchData();
            } else {
                this._filterData();
                this.render();
            }
        }

        /**
         * 刷新
         */
        refresh() {
            if (this._options.url) {
                this._fetchData();
            } else {
                this._filterData();
                this.render();
            }
        }

        /**
         * 重新加载（别名）
         */
        reload() {
            this.refresh();
        }

        /**
         * 销毁
         */
        destroy() {
            if (this._container) {
                this._container.innerHTML = '';
            }
        }
    }


    /**
     * Dialog 类 - 对话框组件
     * 基于 HTML5 <dialog> 元素，提供原生的模态对话框功能
     *
     * 使用示例:
     * const dialog = new Jian.Dialog('#my-dialog', {
     *     title: '编辑用户',
     *     showClose: true,
     *     footer: [
     *         { text: '取消', style: 'bg-clear', action: () => dialog.close() },
     *         { text: '保存', style: 'bg-blue', action: () => console.log('saved') },
     *         { text: '提示', style: '', position: 'left' }
     *     ]
     * });
     * dialog.open();
     * dialog.body();       // 获取 body 元素
     * dialog.body('<p>内容</p>');  // 设置 body 内容
     * dialog.footer();     // 获取 footer 元素
     * dialog.footer('提示文本');  // 设置 footer 内容
     * dialog.close();
     */
    class Dialog {
        /**
         * 构造函数
         * @param {string|Element} query - dialog 元素的选择器或元素本身
         * @param {Object} options - 配置选项
         * @param {string} options.title - 对话框标题
         * @param {boolean} options.showClose - 是否显示关闭按钮（默认 false）
         * @param {Array} options.footer - 底部按钮配置数组 [{text, style, action, position}, ...]
         * @param {string} options.footer[].text - 按钮文本
         * @param {string} options.footer[].style - 按钮样式类
         * @param {Function} options.footer[].action - 点击回调函数
         * @param {string} options.footer[].position - 按钮位置：left|center|right（默认 right）
         * @param {Function} options.onOpen - 打开回调函数
         * @param {Function} options.onClose - 关闭回调函数
         */
        constructor(query, options = {}) {
            this._elem = (typeof query == "object") ? query : window.$(query);
            if (!this._elem || this._elem.tagName !== 'DIALOG') {
                console.error("[Dialog Error] Element must be a <dialog> element");
                return;
            }

            this._options = options;
            this._headerEl = null;
            this._bodyEl = null;
            this._footerEl = null;

            // 保存原始内容
            this._originalContent = Array.from(this._elem.childNodes);

            // 初始化对话框结构
            this._init();
        }

        /**
         * 初始化对话框结构
         */
        _init() {
            const { title, showClose, footer } = this._options;

            // 创建标题栏
            if (title !== undefined) {
                this._headerEl = document.createElement('div');
                this._headerEl.className = 'dialog-header';
                this._elem.insertBefore(this._headerEl, this._elem.firstChild);
                this._headerEl.innerHTML = `<h3 class="dialog-title">${title}</h3>`;

                // 添加关闭按钮
                if (showClose) {
                    const closeBtn = document.createElement('button');
                    closeBtn.className = 'bg-clear';
                    closeBtn.innerHTML = '&times;';
                    closeBtn.onclick = () => this.close();
                    this._headerEl.appendChild(closeBtn);
                }
            }

            // 获取或创建内容区域，从 dialog 标签读取现有内容
            this._bodyEl = this._elem.querySelector('.dialog-body');
            if (!this._bodyEl) {
                this._bodyEl = document.createElement('div');
                this._bodyEl.className = 'dialog-body';
                // 将原始内容移动到 body
                this._originalContent.forEach(node => {
                    this._bodyEl.appendChild(node);
                });
                this._elem.appendChild(this._bodyEl);
            }

            // 通过 JSON 配置创建底部栏
            if (footer && Array.isArray(footer)) {
                this._footerEl = this._elem.querySelector('.dialog-footer');
                if (!this._footerEl) {
                    this._footerEl = document.createElement('div');
                    this._footerEl.className = 'dialog-footer';
                    this._elem.appendChild(this._footerEl);
                }
                this._renderFooter(footer);
            }
        }

        /**
         * 渲染底部按钮
         * @param {Array} footer - 按钮配置数组
         */
        _renderFooter(footer) {
            if (!this._footerEl) return;

            this._footerEl.innerHTML = '';
            footer.forEach((btnConfig, index) => {
                const button = document.createElement('button');
                button.className = `btn ${btnConfig.style || ''}`;
                button.textContent = btnConfig.text || `按钮${index + 1}`;

                // 添加对齐类
                if (btnConfig.position === 'left') {
                    button.classList.add('pull-left');
                } else if (btnConfig.position === 'center') {
                    button.classList.add('pull-center');
                }

                // 绑定点击事件
                if (typeof btnConfig.action === 'function') {
                    button.onclick = btnConfig.action;
                }

                this._footerEl.appendChild(button);
            });
        }

        /**
         * 打开对话框
         * @param {boolean} modal - 是否模态显示（默认 true）
         */
        open(modal = true) {
            if (this._elem) {
                if (modal) {
                    this._elem.showModal();
                } else {
                    this._elem.show();
                }

                // 触发打开回调
                if (typeof this._options.onOpen === 'function') {
                    this._options.onOpen();
                }
            }
        }

        /**
         * 关闭对话框
         */
        close() {
            if (this._elem) {
                this._elem.close();

                // 触发关闭回调
                if (typeof this._options.onClose === 'function') {
                    this._options.onClose();
                }
            }
        }

        /**
         * 检查对话框是否打开
         * @returns {boolean}
         */
        isOpen() {
            return this._elem && this._elem.open;
        }

        /**
         * 获取或设置内容区域
         * @param {string} str - 可选，设置内容区域的 HTML
         * @returns {Element|null} - 返回 body 元素
         */
        body(str) {
            if (str) {
                this._bodyEl.innerHTML = str;
            }
            return this._bodyEl;
        }

        /**
         * 获取或设置底部栏
         * @param {string} str - 可选，设置底部栏的 HTML
         * @returns {Element|null} - 返回 footer 元素
         */
        footer(str) {
            if (str) {
                this._footerEl.innerHTML = str;
            }
            return this._footerEl;
        }

        /**
         * 获取或设置标题栏
         * @param {string} str - 可选，设置标题栏的 HTML
         * @returns {Element|null} - 返回 header 元素
         */
        header(str) {
            if (str) {
                this._headerEl.innerHTML = str;
            }
            return this._headerEl;
        }

        /**
         * 设置标题
         * @param {string} title
         */
        setTitle(title) {
            if (this._headerEl) {
                const titleEl = this._headerEl.querySelector('.dialog-title');
                if (titleEl) {
                    titleEl.textContent = title;
                }
            }
        }
    }


    /**
     * Pagination 类 - 分页组件
     * 提供完整的分页功能，支持总页数、当前页、每页显示页码数等配置
     *
     * 使用示例:
     * const pagination = new Jian.Pagination('#pagination-container', {
     *     total: 100,           // 总条目数
     *     pageSize: 10,         // 每页条目数（默认 10）
     *     currentPage: 1,       // 当前页码（默认 1）
     *     visiblePages: 5,      // 显示的页码按钮数（默认 5）
     *     useHash: true,        // 使用 URL hash 记录页码（默认 false）
     *     hashPrefix: 'page',   // URL hash 前缀（默认 'page'），例如 #page=3
     *     onPageChange: (page) => console.log('跳转到第', page, '页')
     * });
     * pagination.goTo(3);       // 跳转到第 3 页
     * pagination.update({ total: 200 });  // 更新配置
     */
    class Pagination {
        /**
         * 构造函数
         * @param {string|Element} query - 分页容器元素的选择器或元素本身
         * @param {Object} options - 配置选项
         * @param {number} options.total - 总条目数
         * @param {number} options.totalPages - 总页数（可选，与 total 二选一）
         * @param {number} options.pageSize - 每页条目数（默认 10）
         * @param {number} options.currentPage - 当前页码（默认 1）
         * @param {number} options.visiblePages - 显示的页码按钮数（默认 5）
         * @param {boolean} options.useHash - 是否使用 URL hash 记录页码（默认 false）
         * @param {string} options.hashPrefix - URL hash 前缀（默认 'page'）
         * @param {Function} options.onPageChange - 页码变化回调函数
         */
        constructor(query, options = {}) {
            this._elem = (typeof query == "object") ? query : window.$(query);
            if (!this._elem) {
                console.error("[Pagination Error] Element not found for query:", query);
                return;
            }

            this._options = {
                total: options.total || 0,
                totalPages: options.totalPages || null,
                pageSize: options.pageSize || 10,
                currentPage: options.currentPage || 1,
                visiblePages: options.visiblePages || 5,
                useHash: options.useHash || false,
                hashPrefix: options.hashPrefix || 'page',
                onPageChange: options.onPageChange || null
            };

            // 如果启用 hash，从 URL hash 读取初始页码
            if (this._options.useHash) {
                const initialPage = this._getPageFromHash();
                if (initialPage) {
                    this._options.currentPage = initialPage;
                }
                // 监听 hash 变化
                this._boundHandleHashChange = this._handleHashChange.bind(this);
                window.addEventListener('hashchange', this._boundHandleHashChange);
            }

            this._render();
        }

        /**
         * 获取总页数
         * @returns {number}
         */
        get totalPages() {
            // 如果直接提供了 totalPages，则使用它，否则通过 total 和 pageSize 计算
            if (this._options.totalPages !== null) {
                return this._options.totalPages;
            }
            return Math.ceil(this._options.total / this._options.pageSize) || 1;
        }

        /**
         * 获取当前页码
         * @returns {number}
         */
        get currentPage() {
            return this._options.currentPage;
        }

        /**
         * 设置当前页码
         * @param {number} page
         */
        set currentPage(page) {
            this.goTo(page);
        }

        /**
         * 获取每页条目数
         * @returns {number}
         */
        get pageSize() {
            return this._options.pageSize;
        }

        /**
         * 更新配置并重新渲染
         * @param {Object} options - 新的配置选项
         */
        update(options) {
            Object.assign(this._options, options);
            // 确保当前页在有效范围内
            if (this._options.currentPage > this.totalPages) {
                this._options.currentPage = this.totalPages;
            }
            this._render();
        }

        /**
         * 跳转到指定页
         * @param {number} page - 目标页码
         */
        goTo(page) {
            const validPage = Math.max(1, Math.min(page, this.totalPages));
            if (validPage === this._options.currentPage) return;

            this._options.currentPage = validPage;
            this._render();

            // 更新 URL hash
            if (this._options.useHash) {
                this._updateHash(validPage);
            }

            // 调用回调函数
            if (typeof this._options.onPageChange === 'function') {
                this._options.onPageChange(validPage);
            }
        }

        /**
         * 跳转到上一页
         */
        prev() {
            if (this._options.currentPage > 1) {
                this.goTo(this._options.currentPage - 1);
            }
        }

        /**
         * 跳转到下一页
         */
        next() {
            if (this._options.currentPage < this.totalPages) {
                this.goTo(this._options.currentPage + 1);
            }
        }

        /**
         * 跳转到第一页
         */
        first() {
            this.goTo(1);
        }

        /**
         * 跳转到最后一页
         */
        last() {
            this.goTo(this.totalPages);
        }

        /**
         * 渲染分页组件
         */
        _render() {
            const { currentPage, visiblePages } = this._options;
            const totalPages = this.totalPages;

            if (totalPages <= 1) {
                this._elem.innerHTML = '';
                return;
            }

            let html = '<ul class="pagination m0">';

            // 上一页按钮
            html += `<li class="page-item ${currentPage === 1 ? 'disabled' : ''}">
                <a href="javascript:void(0)" class="page-link" ${currentPage === 1 ? 'style="pointer-events: none;"' : `data-action="prev"`}>上一页</a>
            </li>`;

            // 计算显示的页码范围
            let startPage = Math.max(1, currentPage - Math.floor(visiblePages / 2));
            let endPage = Math.min(totalPages, startPage + visiblePages - 1);

            // 调整起始页，确保显示 visiblePages 个页码
            if (endPage - startPage + 1 < visiblePages) {
                startPage = Math.max(1, endPage - visiblePages + 1);
            }

            // 第一页和省略号
            if (startPage > 1) {
                html += `<li class="page-item">
                    <a href="javascript:void(0)" class="page-link" data-action="goto" data-page="1">1</a>
                </li>`;
                if (startPage > 2) {
                    html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
                }
            }

            // 页码按钮
            for (let i = startPage; i <= endPage; i++) {
                html += `<li class="page-item ${i === currentPage ? 'active' : ''}">
                    <a href="javascript:void(0)" class="page-link" data-action="goto" data-page="${i}">${i}</a>
                </li>`;
            }

            // 最后页和省略号
            if (endPage < totalPages) {
                if (endPage < totalPages - 1) {
                    html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
                }
                html += `<li class="page-item">
                    <a href="javascript:void(0)" class="page-link" data-action="goto" data-page="${totalPages}">${totalPages}</a>
                </li>`;
            }

            // 下一页按钮
            html += `<li class="page-item ${currentPage === totalPages ? 'disabled' : ''}">
                <a href="javascript:void(0)" class="page-link" ${currentPage === totalPages ? 'style="pointer-events: none;"' : `data-action="next"`}>下一页</a>
            </li>`;

            html += '</ul>';
            this._elem.innerHTML = html;

            // 附加事件监听器
            this._attachEvents();
        }

        /**
         * 从 URL hash 获取页码
         * @returns {number|null}
         */
        _getPageFromHash() {
            if (!window.location.hash) return null;

            const hashValue = window.location.hash.substring(1); // 去掉 #
            const hashPrefix = this._options.hashPrefix;

            if (hashValue.startsWith(hashPrefix + '=')) {
                const pageStr = hashValue.substring(hashPrefix.length + 1);
                const page = parseInt(pageStr);
                if (!isNaN(page) && page >= 1) {
                    return page;
                }
            }
            return null;
        }

        /**
         * 更新 URL hash
         * @param {number} page
         */
        _updateHash(page) {
            const hashValue = `${this._options.hashPrefix}=${page}`;
            window.location.hash = hashValue;
        }

        /**
         * 处理 hash 变化事件
         */
        _handleHashChange() {
            const page = this._getPageFromHash();
            if (page && page !== this._options.currentPage && page <= this.totalPages) {
                this._options.currentPage = page;
                this._render();
                if (typeof this._options.onPageChange === 'function') {
                    this._options.onPageChange(page);
                }
            }
        }

        /**
         * 附加事件监听器
         */
        _attachEvents() {
            // 移除旧的点击事件监听器
            if (this._clickHandler) {
                this._elem.removeEventListener('click', this._clickHandler);
            }

            // 添加新的事件监听器（事件委托）
            this._clickHandler = (e) => {
                const link = e.target.closest('a.page-link');
                if (!link) return;

                // 检查是否禁用
                if (link.style.pointerEvents === 'none') return;

                const action = link.dataset.action;
                if (action === 'prev') {
                    this.prev();
                } else if (action === 'next') {
                    this.next();
                } else if (action === 'goto') {
                    const page = parseInt(link.dataset.page);
                    this.goTo(page);
                }
            };

            this._elem.addEventListener('click', this._clickHandler);
        }

        /**
         * 销毁分页组件，移除事件监听器
         */
        destroy() {
            if (this._clickHandler) {
                this._elem.removeEventListener('click', this._clickHandler);
                this._clickHandler = null;
            }
            if (this._boundHandleHashChange && this._options.useHash) {
                window.removeEventListener('hashchange', this._boundHandleHashChange);
                this._boundHandleHashChange = null;
            }
            if (this._elem) {
                this._elem.innerHTML = '';
            }
        }
    }


    /**
     * Form 类 - 表单组件
     * 支持数据绑定、验证、提交、多页面向导、Dialog 模式
     *
     * 使用示例:
     * const form = new Jian.Form('#my-form', {
     *     action: '/api/users',
     *     method: 'POST',  // 'POST' | 'JSON'
     *     data: { name: '', email: '' },
     *     fields: {
     *         name: { label: '姓名', type: 'text', required: true },
     *         email: { label: '邮箱', type: 'email', required: true }
     *     },
     *     buttons: [
     *         { text: '提交', type: 'submit', style: 'bg-blue' }
     *     ],
     *     onSubmit: (data, valid) => { /* ... *\/ }
     * });
     */
    class Form {
        /**
         * 构造函数
         * @param {string|Element|Object} query - 表单元素选择器、元素本身，或配置对象(dialog模式)
         * @param {Object} options - 配置选项
         */
        constructor(query, options = {}) {
            // Dialog 模式：query 是配置对象
            if (typeof query === 'object' && query.dialog !== undefined) {
                options = query;
                query = null;
            }

            this._options = Object.assign({
                action: '',
                method: 'POST',        // 'POST' | 'JSON'
                data: {},
                fields: {},
                pages: null,           // 多页面配置
                buttons: [],           // 按钮配置
                dialog: false,         // Dialog 模式
                title: '',
                width: '500px',
                onSubmit: null,
                onChange: null,
                onValidate: null
            }, options);

            this._data = Object.assign({}, this._options.data);
            this._errors = {};
            this._currentPage = 0;
            this._dialogEl = null;
            this._formEl = null;

            // 初始化
            if (this._options.dialog) {
                this._initDialog();
            } else {
                this._formEl = (typeof query === 'string') ? $(query) : query;
            }

            if (this._formEl) {
                this._init();
            }
        }

        /**
         * 初始化表单
         */
        _init() {
            // 如果没有 fields 配置，尝试从现有表单读取
            if (Object.keys(this._options.fields).length === 0) {
                this._readFieldsFromDOM();
            } else {
                // 生成表单 HTML
                this._generateForm();
            }

            // 绑定按钮事件
            this._bindButtons();

            // 绑定数据同步事件
            this._bindDataSync();

            // 绑定提交事件
            this._bindSubmit();
        }

        /**
         * 初始化 Dialog 模式
         */
        _initDialog() {
            // 创建 Dialog 元素
            this._dialogEl = document.createElement('dialog');
            this._dialogEl.className = 'dialog';
            this._dialogEl.style.width = this._options.width;

            // 创建 Header
            const header = document.createElement('div');
            header.className = 'dialog-header';
            header.innerHTML = `
                <h3 class="dialog-title">${this._options.title}</h3>
                <button class="btn btn-ghost dialog-close">×</button>
            `;
            this._dialogEl.appendChild(header);

            // 创建 Body
            const body = document.createElement('div');
            body.className = 'dialog-body';
            this._formEl = document.createElement('form');
            body.appendChild(this._formEl);
            this._dialogEl.appendChild(body);

            // 创建 Footer
            const footer = document.createElement('div');
            footer.className = 'dialog-footer';
            this._dialogEl.appendChild(footer);

            document.body.appendChild(this._dialogEl);

            // 绑定关闭按钮
            header.querySelector('.dialog-close').onclick = () => this.close();
            this._dialogEl.addEventListener('click', (e) => {
                if (e.target === this._dialogEl) this.close();
            });
        }

        /**
         * 从 DOM 读取现有表单字段
         */
        _readFieldsFromDOM() {
            if (!this._formEl) return;

            const inputs = this._formEl.querySelectorAll('input, select, textarea');
            inputs.forEach(input => {
                const name = input.name || input.id;
                if (!name) return;

                this._options.fields[name] = {
                    label: input.getAttribute('placeholder') || name,
                    type: input.type || input.tagName.toLowerCase(),
                    required: input.required,
                    value: input.value
                };

                // 同步初始值
                if (input.value) {
                    this._data[name] = input.value;
                }
            });
        }

        /**
         * 生成表单 HTML
         */
        _generateForm() {
            if (!this._formEl) return;

            let html = '';

            // 多页面模式
            if (this._options.pages) {
                html = this._generateWizard();
            } else {
                // 单页面
                html = this._generateFields(this._options.fields);
            }

            this._formEl.innerHTML = html;

            // Dialog 模式：按钮放到 footer
            if (this._options.dialog && this._dialogEl) {
                const footer = this._dialogEl.querySelector('.dialog-footer');
                if (footer) {
                    footer.innerHTML = this._generateButtons();
                }
            } else {
                // 普通模式：按钮放到 form 内
                this._formEl.innerHTML += this._generateButtons();
            }
        }

        /**
         * 生成向导结构
         */
        _generateWizard() {
            let html = '<div class="form-steps">';

            this._options.pages.forEach((page, i) => {
                html += `<div class="form-step${i === 0 ? ' active' : ''}" data-step="${i}">
                    <span class="step-number">${i + 1}</span>
                    <span class="step-title">${page.title}</span>
                </div>`;
            });

            html += '</div>';

            // 生成各页面
            this._options.pages.forEach((page, i) => {
                html += `<div class="form-page${i === 0 ? ' active' : ''}" data-page="${i}">`;

                if (page.summary) {
                    // 摘要页
                    html += '<div class="form-summary"></div>';
                } else {
                    html += this._generateFields(page.fields);
                }

                html += '</div>';
            });

            return html;
        }

        /**
         * 生成字段 HTML
         * @param {Object} fields - 字段配置
         * @returns {string} HTML 字符串
         */
        _generateFields(fields) {
            let html = '';

            for (const [name, config] of Object.entries(fields)) {
                const value = this._data[name] || config.value || '';
                const required = config.required ? 'required' : '';
                const placeholder = config.placeholder || '';

                html += `<div class="form-group" data-field="${name}">`;

                // 标签
                if (config.label) {
                    html += `<label class="form-label">${config.label}${config.required ? ' <span class="text-red">*</span>' : ''}</label>`;
                }

                // 输入框
                switch (config.type) {
                    case 'select':
                        html += this._generateSelect(name, config, value);
                        break;
                    case 'textarea':
                        html += this._generateTextarea(name, config, value);
                        break;
                    case 'radio':
                        html += this._generateRadio(name, config, value);
                        break;
                    case 'checkbox':
                        html += this._generateCheckbox(name, config, value);
                        break;
                    default:
                        html += this._generateInput(name, config, value);
                }

                // 错误提示
                html += `<div class="form-error" data-error="${name}"></div>`;

                html += '</div>';
            }

            return html;
        }

        /**
         * 生成 input 元素
         */
        _generateInput(name, config, value) {
            const type = config.type || 'text';
            const attrs = [
                `name="${name}"`,
                `type="${type}"`,
                `value="${this._escapeHtml(value)}"`,
                config.placeholder ? `placeholder="${config.placeholder}"` : '',
                config.required ? 'required' : '',
                config.min !== undefined ? `min="${config.min}"` : '',
                config.max !== undefined ? `max="${config.max}"` : '',
                config.pattern ? `pattern="${config.pattern}"` : ''
            ].filter(Boolean).join(' ');

            return `<input class="input" ${attrs}>`;
        }

        /**
         * 生成 select 元素
         */
        _generateSelect(name, config, value) {
            let html = `<select class="select" name="${name}" ${config.required ? 'required' : ''}>`;

            if (config.placeholder) {
                html += `<option value="">${config.placeholder}</option>`;
            }

            (config.options || []).forEach(opt => {
                const optValue = typeof opt === 'object' ? opt.value : opt;
                const optText = typeof opt === 'object' ? opt.text : opt;
                const selected = optValue == value ? 'selected' : '';
                html += `<option value="${optValue}" ${selected}>${optText}</option>`;
            });

            html += '</select>';
            return html;
        }

        /**
         * 生成 textarea 元素
         */
        _generateTextarea(name, config, value) {
            const rows = config.rows || 4;
            return `<textarea class="input" name="${name}" rows="${rows}" 
                ${config.placeholder ? `placeholder="${config.placeholder}"` : ''}
                ${config.required ? 'required' : ''}>${this._escapeHtml(value)}</textarea>`;
        }

        /**
         * 生成 radio 元素
         */
        _generateRadio(name, config, value) {
            let html = '<div class="form-radio-group">';

            (config.options || []).forEach(opt => {
                const optValue = typeof opt === 'object' ? opt.value : opt;
                const optText = typeof opt === 'object' ? opt.text : opt;
                const checked = optValue == value ? 'checked' : '';

                html += `<label class="form-radio-label">
                    <input type="radio" name="${name}" value="${optValue}" ${checked} ${config.required ? 'required' : ''}>
                    <span>${optText}</span>
                </label>`;
            });

            html += '</div>';
            return html;
        }

        /**
         * 生成 checkbox 元素
         */
        _generateCheckbox(name, config, value) {
            const checked = value ? 'checked' : '';
            return `<label class="form-checkbox-label">
                <input type="checkbox" name="${name}" value="true" ${checked} ${config.required ? 'required' : ''}>
                <span>${config.label || ''}</span>
            </label>`;
        }

        /**
         * 生成按钮
         */
        _generateButtons() {
            if (!this._options.buttons || this._options.buttons.length === 0) {
                // 默认生成提交按钮
                this._options.buttons = [{ text: '提交', type: 'submit', style: 'bg-blue' }];
            }

            let html = '<div class="form-buttons">';

            this._options.buttons.forEach(btn => {
                const type = btn.type === 'submit' ? 'submit' : 
                             btn.type === 'reset' ? 'reset' : 'button';
                const action = btn.type !== 'submit' && btn.type !== 'reset' ? 
                    `data-action="${btn.type}"` : '';

                html += `<button type="${type}" class="btn ${btn.style || ''}" ${action}>${btn.text}</button>`;
            });

            html += '</div>';
            return html;
        }

        /**
         * 绑定按钮事件
         */
        _bindButtons() {
            if (!this._formEl) return;

            // 表单内的按钮
            this._formEl.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-action]');
                if (!btn) return;

                const action = btn.dataset.action;

                switch (action) {
                    case 'prev':
                        this.prev();
                        break;
                    case 'next':
                        this.next();
                        break;
                    case 'close':
                        this.close();
                        break;
                    case 'reset':
                        this.reset();
                        break;
                    default:
                        // 自定义按钮，触发 onSubmit 但不提交表单
                        if (typeof this._options.onSubmit === 'function') {
                            const data = this.getData();
                            this._options.onSubmit(data, true, action);
                        }
                }
            });

            // Dialog 模式：footer 按钮
            if (this._options.dialog && this._dialogEl) {
                this._dialogEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('[data-action]');
                    if (!btn) return;

                    const action = btn.dataset.action;

                    switch (action) {
                        case 'prev':
                            this.prev();
                            break;
                        case 'next':
                            this.next();
                            break;
                        case 'close':
                            this.close();
                            break;
                        case 'reset':
                            this.reset();
                            break;
                        default:
                            if (typeof this._options.onSubmit === 'function') {
                                const data = this.getData();
                                this._options.onSubmit(data, true, action);
                            }
                    }
                });
            }
        }

        /**
         * 绑定数据同步
         */
        _bindDataSync() {
            if (!this._formEl) return;

            // 输入事件同步数据
            this._formEl.addEventListener('input', (e) => {
                const input = e.target;
                const name = input.name;
                if (!name) return;

                // 同步数据
                if (input.type === 'checkbox') {
                    this._data[name] = input.checked;
                } else {
                    this._data[name] = input.value;
                }

                // 清除该字段的错误
                this._clearFieldError(name);

                // 触发 onChange
                if (typeof this._options.onChange === 'function') {
                    this._options.onChange(name, this._data[name], this._data);
                }
            });

            // change 事件处理 select 等
            this._formEl.addEventListener('change', (e) => {
                const input = e.target;
                const name = input.name;
                if (!name) return;

                if (input.type === 'checkbox') {
                    this._data[name] = input.checked;
                } else if (input.type === 'radio') {
                    if (input.checked) {
                        this._data[name] = input.value;
                    }
                } else {
                    this._data[name] = input.value;
                }

                // 清除该字段的错误
                this._clearFieldError(name);
            });
        }

        /**
         * 绑定提交事件
         */
        _bindSubmit() {
            if (!this._formEl) return;

            this._formEl.addEventListener('submit', (e) => {
                e.preventDefault();

                // 验证
                const valid = this.validate();
                if (!valid) return;

                // 提交
                this.submit();
            });
        }

        /**
         * 转义 HTML
         */
        _escapeHtml(str) {
            if (str === null || str === undefined) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        /**
         * 获取表单数据
         * @returns {Object} 表单数据
         */
        getData() {
            return Object.assign({}, this._data);
        }

        /**
         * 设置表单数据
         * @param {Object} obj - 要设置的数据
         */
        setData(obj) {
            Object.assign(this._data, obj);

            // 同步到 DOM
            if (this._formEl) {
                for (const [name, value] of Object.entries(obj)) {
                    const input = this._formEl.querySelector(`[name="${name}"]`);
                    if (input) {
                        if (input.type === 'checkbox') {
                            input.checked = value;
                        } else {
                            input.value = value;
                        }
                    }
                }
            }
        }

        /**
         * 验证表单
         * @returns {boolean} 是否通过验证
         */
        validate() {
            this._errors = {};
            let valid = true;

            // 获取要验证的字段
            const fields = this._getCurrentFields();

            for (const [name, config] of Object.entries(fields)) {
                const value = this._data[name];
                const error = this._validateField(name, value, config);

                if (error) {
                    this._errors[name] = error;
                    this._showFieldError(name, error);
                    valid = false;
                } else {
                    this._clearFieldError(name);
                }
            }

            // 触发 onValidate 回调
            if (typeof this._options.onValidate === 'function') {
                this._options.onValidate(valid, this._errors);
            }

            return valid;
        }

        /**
         * 获取当前页的字段 (多页面模式)
         */
        _getCurrentFields() {
            if (!this._options.pages) {
                return this._options.fields;
            }

            const page = this._options.pages[this._currentPage];
            return page ? page.fields : {};
        }

        /**
         * 验证单个字段
         * @param {string} name - 字段名
         * @param {*} value - 字段值
         * @param {Object} config - 字段配置
         * @returns {string|null} 错误信息或 null
         */
        _validateField(name, value, config) {
            // 必填验证
            if (config.required) {
                if (value === '' || value === null || value === undefined) {
                    return config.message || `${config.label || name} 为必填项`;
                }
            }

            // 如果为空且非必填，跳过其他验证
            if (value === '' || value === null || value === undefined) {
                return null;
            }

            // 最小长度
            if (config.minLength && String(value).length < config.minLength) {
                return `最少输入 ${config.minLength} 个字符`;
            }

            // 最大长度
            if (config.maxLength && String(value).length > config.maxLength) {
                return `最多输入 ${config.maxLength} 个字符`;
            }

            // 最小值
            if (config.min !== undefined && Number(value) < config.min) {
                return `不能小于 ${config.min}`;
            }

            // 最大值
            if (config.max !== undefined && Number(value) > config.max) {
                return `不能大于 ${config.max}`;
            }

            // 正则验证
            if (config.pattern) {
                const regex = typeof config.pattern === 'string' ? 
                    new RegExp(config.pattern) : config.pattern;
                if (!regex.test(value)) {
                    return config.message || '格式不正确';
                }
            }

            // 邮箱验证
            if (config.email) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(value)) {
                    return config.message || '请输入有效的邮箱地址';
                }
            }

            // 自定义验证函数
            if (typeof config.validator === 'function') {
                const result = config.validator(value, this._data);
                if (result !== true && result !== undefined) {
                    return result;
                }
            }

            return null;
        }

        /**
         * 显示字段错误
         */
        _showFieldError(name, message) {
            if (!this._formEl) return;

            const errorEl = this._formEl.querySelector(`[data-error="${name}"]`);
            if (errorEl) {
                errorEl.textContent = message;
                errorEl.classList.add('active');
            }

            // 给输入框添加错误样式
            const input = this._formEl.querySelector(`[name="${name}"]`);
            if (input) {
                input.classList.add('input-error');
            }
        }

        /**
         * 清除字段错误
         */
        _clearFieldError(name) {
            if (!this._formEl) return;

            const errorEl = this._formEl.querySelector(`[data-error="${name}"]`);
            if (errorEl) {
                errorEl.textContent = '';
                errorEl.classList.remove('active');
            }

            const input = this._formEl.querySelector(`[name="${name}"]`);
            if (input) {
                input.classList.remove('input-error');
            }
        }

        /**
         * 设置错误信息
         * @param {Object} errors - { fieldName: errorMessage }
         */
        setErrors(errors) {
            for (const [name, message] of Object.entries(errors)) {
                this._showFieldError(name, message);
            }
        }

        /**
         * 清除所有错误
         */
        clearErrors() {
            this._errors = {};
            if (!this._formEl) return;

            this._formEl.querySelectorAll('.form-error').forEach(el => {
                el.textContent = '';
                el.classList.remove('active');
            });

            this._formEl.querySelectorAll('.input-error').forEach(el => {
                el.classList.remove('input-error');
            });
        }

        /**
         * 重置表单
         */
        reset() {
            // 重置数据
            this._data = Object.assign({}, this._options.data);

            // 重置 DOM
            if (this._formEl) {
                this._formEl.reset();

                // 重新设置值
                for (const [name, value] of Object.entries(this._data)) {
                    const input = this._formEl.querySelector(`[name="${name}"]`);
                    if (input) {
                        if (input.type === 'checkbox') {
                            input.checked = value;
                        } else {
                            input.value = value;
                        }
                    }
                }
            }

            // 清除错误
            this.clearErrors();
        }

        /**
         * 提交表单
         * @returns {Promise} 提交结果
         */
        submit() {
            const data = this.getData();
            const method = this._options.method.toUpperCase();

            // 如果有 onSubmit 回调，优先使用
            if (typeof this._options.onSubmit === 'function') {
                const valid = this.validate();
                this._options.onSubmit(data, valid);
                return Promise.resolve(data);
            }

            // 如果没有 action，直接返回数据
            if (!this._options.action) {
                return Promise.resolve(data);
            }

            // 发送请求
            let fetchOptions = {
                method: method === 'JSON' ? 'POST' : 'POST'
            };

            if (method === 'JSON') {
                fetchOptions.headers = { 'Content-Type': 'application/json' };
                fetchOptions.body = JSON.stringify(data);
            } else {
                // FormData
                const formData = new FormData();
                for (const [key, value] of Object.entries(data)) {
                    formData.append(key, value);
                }
                fetchOptions.body = formData;
            }

            return fetch(this._options.action, fetchOptions)
                .then(res => res.json())
                .catch(err => {
                    console.error('[Form Error]', err);
                    throw err;
                });
        }

        /**
         * 下一页 (向导模式)
         */
        next() {
            if (!this._options.pages) return;

            // 验证当前页
            const valid = this.validate();
            if (!valid) return;

            if (this._currentPage < this._options.pages.length - 1) {
                this._currentPage++;
                this._updateWizard();
            }
        }

        /**
         * 上一页 (向导模式)
         */
        prev() {
            if (!this._options.pages) return;

            if (this._currentPage > 0) {
                this._currentPage--;
                this._updateWizard();
            }
        }

        /**
         * 跳转到指定页 (向导模式)
         * @param {number} page - 页码 (0-based)
         */
        goTo(page) {
            if (!this._options.pages) return;

            if (page >= 0 && page < this._options.pages.length) {
                this._currentPage = page;
                this._updateWizard();
            }
        }

        /**
         * 更新向导显示
         */
        _updateWizard() {
            if (!this._formEl) return;

            // 更新步骤指示器
            this._formEl.querySelectorAll('.form-step').forEach((step, i) => {
                step.classList.toggle('active', i === this._currentPage);
                step.classList.toggle('completed', i < this._currentPage);
            });

            // 更新页面显示
            this._formEl.querySelectorAll('.form-page').forEach((page, i) => {
                page.classList.toggle('active', i === this._currentPage);
            });

            // 更新摘要页 (如果有)
            const summaryEl = this._formEl.querySelector('.form-summary');
            if (summaryEl) {
                this._renderSummary(summaryEl);
            }

            // 更新按钮状态
            this._updateButtons();
        }

        /**
         * 渲染摘要页
         */
        _renderSummary(el) {
            const fields = this._options.fields;
            let html = '<div class="form-summary-content">';

            for (const [name, value] of Object.entries(this._data)) {
                const config = fields[name];
                if (!config || !config.label) continue;

                html += `<div class="summary-item">
                    <span class="summary-label">${config.label}</span>
                    <span class="summary-value">${this._escapeHtml(value) || '-'}</span>
                </div>`;
            }

            html += '</div>';
            el.innerHTML = html;
        }

        /**
         * 更新按钮状态
         */
        _updateButtons() {
            if (!this._formEl) return;

            const totalPages = this._options.pages ? this._options.pages.length : 1;
            const isFirst = this._currentPage === 0;
            const isLast = this._currentPage === totalPages - 1;

            // 确定按钮容器
            let container = this._formEl;
            if (this._options.dialog && this._dialogEl) {
                container = this._dialogEl;
            }

            // 更新 prev 按钮
            const prevBtn = container.querySelector('[data-action="prev"]');
            if (prevBtn) {
                prevBtn.disabled = isFirst;
                prevBtn.classList.toggle('disabled', isFirst);
            }

            // 更新 next 按钮
            const nextBtn = container.querySelector('[data-action="next"]');
            if (nextBtn) {
                nextBtn.style.display = isLast ? 'none' : '';
            }

            // 更新 submit 按钮
            const submitBtn = container.querySelector('[type="submit"]');
            if (submitBtn) {
                submitBtn.style.display = isLast ? '' : 'none';
            }
        }

        /**
         * 打开 Dialog
         */
        open() {
            if (this._dialogEl) {
                this._dialogEl.showModal();
            }
        }

        /**
         * 关闭 Dialog
         */
        close() {
            if (this._dialogEl) {
                this._dialogEl.close();
            }
        }

        /**
         * 销毁实例
         */
        destroy() {
            if (this._dialogEl) {
                this._dialogEl.remove();
                this._dialogEl = null;
            }
             this._formEl = null;
        }
    }

    /**
     * Toast 消息提示函数
     * 显示临时通知消息，支持成功/错误/信息/警告四种类型
     *
     * @param {string} message - 消息内容
     * @param {string} type - 消息类型：success|error|info|warning（默认 'info'）
     * @param {number} duration - 显示时长（毫秒，默认 3000ms）
     *
     * 使用示例:
     * Jian.Toast('操作成功！', 'success', 2000);
     * Jian.Toast('发生错误', 'error');
     * Jian.Toast('请注意', 'info', 5000);
     */
    function Toast(message, type = 'info', duration = 3000) {
        // 获取或创建 toast 容器
        const container = document.getElementById('toast-container') || (() => {
            const tc = document.createElement('div');
            tc.id = 'toast-container';
            tc.className = 'toast-container'
            document.body.appendChild(tc);
            return tc;
        })();

        // 创建 toast 元素
        const toast = document.createElement('div');
        toast.className = 'toast ' + type || 'info';

        // 图标定义
        const iconText = {
            success: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-check-circle-fill" viewBox="0 0 16 16"><path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0m-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z" /></svg>',
            error: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-x-circle-fill" viewBox="0 0 16 16"><path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0M5.354 4.646a.5.5 0 1 0-.708.708L7.293 8l-2.647 2.646a.5.5 0 0 0 .708.708L8 8.707l2.646 2.647a.5.5 0 0 0 .708-.708L8.707 8l2.647-2.646a.5.5 0 0 0-.708-.708L8 7.293z" /></svg>',
            info: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-info-circle-fill" viewBox="0 0 16 16"><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16m.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2" /></svg>',
            warning: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-info-circle-fill" viewBox="0 0 16 16"><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16m.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2" /></svg>'
        };

        // 构建 toast 内容：图标 + 消息 + 关闭按钮
        toast.innerHTML = `<span class="icon">${iconText[type]}</span><span class="message">${message}</span><span class="close" onclick="this.parentElement.remove()">×</span>`;

        // 添加到容器
        container.appendChild(toast);

        // 自动移除
        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease';
            toast.addEventListener('animationend', () => toast.remove());
        }, duration || 3000);
    }

    /**
     * Theme 主题管理
     * 亮色/暗色/跟随系统 + 主题色
     */
    const Theme = {
        colorMap: {
            blue: { color: '#3b82f6', text: '#ffffff' },
            green: { color: '#31c48d', text: '#ffffff' },
            red: { color: '#ef4444', text: '#ffffff' },
            yellow: { color: '#ffbf00', text: '#1f2937' },
            orange: { color: '#f97316', text: '#ffffff' },
            purple: { color: '#a855f7', text: '#ffffff' },
            pink: { color: '#ec4899', text: '#ffffff' },
            cyan: { color: '#06b6d4', text: '#ffffff' },
            indigo: { color: '#6366f1', text: '#ffffff' },
            miku: { color: '#39C5BB', text: '#ffffff' }
        },

        init() {
            // 兼容旧版 key: theme-dark=true/false
            let mode = localStorage.getItem('theme-mode');
            if (!mode) {
                const legacy = localStorage.getItem('theme-dark');
                if (legacy === 'true') mode = 'dark';
                else if (legacy === 'false') mode = 'light';
                else mode = 'auto';
            }
            this._mode = mode;
            this._applyMode(mode);

            const themeColor = localStorage.getItem('theme-color');
            const themeText = localStorage.getItem('theme-text');
            if (themeColor) {
                document.documentElement.style.setProperty('--theme-color', themeColor);
                if (themeText) document.documentElement.style.setProperty('--theme-text', themeText);
            }

            // 跟随系统变化
            if (window.matchMedia) {
                const mq = window.matchMedia('(prefers-color-scheme: dark)');
                const handler = () => { if (this._mode === 'auto') this._applyMode('auto'); };
                if (mq.addEventListener) mq.addEventListener('change', handler);
                else if (mq.addListener) mq.addListener(handler);
            }

            this._syncUI();
        },

        getMode() { return this._mode || 'auto'; },

        setMode(mode) {
            const m = (mode === 'dark' || mode === 'light' || mode === 'auto') ? mode : 'auto';
            this._mode = m;
            localStorage.setItem('theme-mode', m);
            // 保持旧 key 兼容
            localStorage.setItem('theme-dark', this._isDark() ? 'true' : 'false');
            this._applyMode(m);
            this._syncUI();
        },

        toggle() {
            // 点击按钮：在亮/暗之间切换（若当前是 auto，则按实际显示反向切换）
            const dark = this._isDark();
            this.setMode(dark ? 'light' : 'dark');
        },

        toggleDark() { this.toggle(); },

        _isDark() {
            if (this._mode === 'dark') return true;
            if (this._mode === 'light') return false;
            return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        },

        _applyMode(mode) {
            const dark = mode === 'dark' ? true : (mode === 'light' ? false : !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
            document.body.classList.toggle('dark', dark);
        },

        setColor(colorOrName, textColor) {
            let color, text;
            if (this.colorMap[colorOrName]) {
                color = this.colorMap[colorOrName].color;
                text = textColor || this.colorMap[colorOrName].text;
            } else {
                color = colorOrName;
                text = textColor || this._calculateTextColor(color);
            }
            document.documentElement.style.setProperty('--theme-color', color);
            document.documentElement.style.setProperty('--theme-text', text);
            localStorage.setItem('theme-color', color);
            localStorage.setItem('theme-text', text);
            this._syncUI();
        },

        _calculateTextColor(bgColor) {
            const rgb = this._hexToRgb(bgColor);
            if (!rgb) return '#ffffff';
            const yiq = ((rgb.r * 299) + (rgb.g * 587) + (rgb.b * 114)) / 1000;
            return yiq >= 128 ? '#1f2937' : '#ffffff';
        },

        _hexToRgb(hex) {
            hex = (hex || '').replace(/^#/, '');
            if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
            if (hex.length !== 6) return null;
            return { r: parseInt(hex.substring(0,2),16), g: parseInt(hex.substring(2,4),16), b: parseInt(hex.substring(4,6),16) };
        },

        _syncUI() {
            this._updateToggleButton();
            this._updateModeButtons();
            this._updateColorPicker();
        },

        _updateToggleButton() {
            // 头部按钮（支持新旧结构）
            const isDark = this._isDark();
            const mode = this.getMode();
            const icon = mode === 'auto' ? 'bi-circle-half' : (isDark ? 'bi-sun' : 'bi-moon-stars');
            document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
                btn.innerHTML = `<i class="bi ${icon}"></i>`;
                btn.title = mode === 'auto' ? '主题：跟随系统（点击切换亮/暗）' : (isDark ? '切换到亮色模式' : '切换到暗色模式');
            });
            // 兼容旧的 .theme-toggle
            const toggleBtn = document.querySelector('.theme-toggle');
            if (toggleBtn && !toggleBtn.hasAttribute('data-theme-toggle')) {
                toggleBtn.innerHTML = isDark ? '<i class="bi bi-sun-fill"></i> 切换亮色模式' : '<i class="bi bi-moon-stars-fill"></i> 切换深色模式';
            }
        },

        _updateModeButtons() {
            const mode = this.getMode();
            document.querySelectorAll('[data-theme-mode]').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-theme-mode') === mode);
            });
        },

        _updateColorPicker() {
            const currentColor = getComputedStyle(document.documentElement).getPropertyValue('--theme-color').trim();
            const options = document.querySelectorAll('.theme-color-option');
            options.forEach(option => {
                const optionColor = option.dataset.color;
                option.classList.toggle('active', optionColor === currentColor);
            });
        }
    };

    window.Jian = window.Jian || {};
    const Pjax = {
        _bound: false,
        _options: null,
        init(options = {}) {
            this._options = Object.assign({
                links: 'a[data-pjax], .sidebar-nav a[href]',
                replace: ['.main-content'],
                container: null,
                executeScripts: true,
                scrollToTop: true
            }, options);
            if (this._options.container && !options.replace) {
                this._options.replace = [this._options.container];
            }
            if (typeof this._options.replace === 'string') this._options.replace = [this._options.replace];
            if (typeof this._options.links === 'string') this._options.links = [this._options.links];

            if (this._bound) return this;
            this._bound = true;

            document.addEventListener('click', (e) => {
                if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                const selectors = this._options.links || [];
                let link = null;
                for (const sel of selectors) {
                    link = e.target.closest(sel);
                    if (link) break;
                }
                if (!link) return;
                if (link.hasAttribute('download') || link.getAttribute('target') === '_blank') return;
                const href = link.getAttribute('href');
                if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
                const url = new URL(href, window.location.href);
                if (url.origin !== window.location.origin) return;
                e.preventDefault();
                this.load(url.href, true);
            });

            window.addEventListener('popstate', (e) => {
                const url = (e.state && e.state.pjaxUrl) || window.location.href;
                this.load(url, false);
            });

            history.replaceState({ pjaxUrl: window.location.href }, '', window.location.href);
            return this;
        },

        async load(url, push = true) {
            const opts = this._options || {};
            try {
                const res = await fetch(url, { headers: { 'X-PJAX': 'true' } });
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const html = await res.text();
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const selectors = opts.replace || [];
                selectors.forEach(sel => {
                    const current = document.querySelector(sel);
                    const next = doc.querySelector(sel);
                    if (current && next) {
                        current.innerHTML = next.innerHTML;
                    }
                });
                if (doc.title) document.title = doc.title;

                if (opts.executeScripts !== false) {
                    for (const sel of selectors) {
                        const current = document.querySelector(sel);
                        if (!current) continue;
                        await this._runScripts(current);
                    }
                }

                document.querySelectorAll('.sidebar-nav a[href]').forEach(a => {
                    try {
                        const u = new URL(a.getAttribute('href'), window.location.href);
                        const isActive = u.href === new URL(url, window.location.href).href;
                        a.classList.toggle('active', isActive);
                        const subItem = a.closest('.sidebar-submenu')?.closest('.sidebar-nav-item.has-sub');
                        if (subItem && isActive) subItem.classList.add('open');
                    } catch (_) {}
                });
                document.querySelectorAll('.sidebar-nav-item.has-sub').forEach(li => {
                    if (li.querySelector('a.active')) li.classList.add('open');
                });

                if (push) history.pushState({ pjaxUrl: url }, '', url);
                if (opts.scrollToTop !== false) window.scrollTo(0, 0);
                document.dispatchEvent(new CustomEvent('pjax:loaded', { detail: { url } }));
            } catch (err) {
                console.error('[PJAX] load failed:', err);
                window.location.href = url;
            }
        },

        async _runScripts(container) {
            const scripts = Array.from(container.querySelectorAll('script'));
            for (const oldScript of scripts) {
                const s = document.createElement('script');
                for (const attr of Array.from(oldScript.attributes)) {
                    s.setAttribute(attr.name, attr.value);
                }
                if (!oldScript.src) {
                    const code = oldScript.textContent || '';
                    const type = (oldScript.getAttribute('type') || '').trim();
                    if (!type || type === 'text/javascript') {
                        s.textContent = `(function(){\n${code}\n})();`;
                    } else {
                        s.textContent = code;
                    }
                }
                oldScript.parentNode.replaceChild(s, oldScript);
                if (s.src) {
                    await new Promise((resolve) => { s.onload = resolve; s.onerror = resolve; });
                }
            }
        }
    };

    window.Jian.Table = Table;
    window.Jian.Dialog = Dialog;
    window.Jian.Form = Form;
    window.Jian.Pagination = Pagination;
    window.Jian.Toast = Toast;

    const Sidebar = {
        _mql: null,
        init() {
            const mode = localStorage.getItem('jian-sidebar-mode') || 'accordion';
            this.setMode(mode, false);

            this._mql = window.matchMedia ? window.matchMedia('(max-width: 900px)') : null;
            const applyResponsive = () => {
                const mobile = this._mql ? this._mql.matches : window.innerWidth <= 900;
                document.body.classList.toggle('sidebar-mobile', mobile);
                document.body.classList.remove('sidebar-mobile-open');
                if (mobile) {
                    // 小屏：默认折叠为 icon-only（不完全隐藏）
                    document.body.classList.add('sidebar-collapsed');
                } else {
                    const collapsed = localStorage.getItem('jian-sidebar-collapsed') === '1';
                    document.body.classList.toggle('sidebar-collapsed', collapsed);
                }
            };
            applyResponsive();
            if (this._mql) {
                if (this._mql.addEventListener) this._mql.addEventListener('change', applyResponsive);
                else if (this._mql.addListener) this._mql.addListener(applyResponsive);
            } else {
                window.addEventListener('resize', applyResponsive);
            }
        },
        setMode(mode, persist = true) {
            const m = mode === 'grouped' ? 'grouped' : 'accordion';
            document.querySelectorAll('.sidebar').forEach(sb => sb.setAttribute('data-mode', m));
            if (persist) localStorage.setItem('jian-sidebar-mode', m);
            if (m === 'grouped') {
                document.querySelectorAll('.sidebar-nav-item.has-sub').forEach(li => li.classList.add('open'));
            }
            return m;
        },
        toggleMode() {
            const cur = localStorage.getItem('jian-sidebar-mode') || 'accordion';
            return this.setMode(cur === 'grouped' ? 'accordion' : 'grouped', true);
        },
        isMobile() { return document.body.classList.contains('sidebar-mobile'); },
        openMobile() {
            document.body.classList.add('sidebar-mobile-open');
            document.body.classList.remove('sidebar-collapsed'); // 浮层展开显示完整侧栏
        },
        closeMobile() {
            document.body.classList.remove('sidebar-mobile-open');
            if (this.isMobile()) document.body.classList.add('sidebar-collapsed'); // 回到 icon-only
        },
        toggleCollapse() {
            if (this.isMobile()) {
                if (document.body.classList.contains('sidebar-mobile-open')) this.closeMobile();
                else this.openMobile();
                return;
            }
            document.body.classList.toggle('sidebar-collapsed');
            localStorage.setItem('jian-sidebar-collapsed', document.body.classList.contains('sidebar-collapsed') ? '1' : '0');
        }
    };

    window.Jian.Theme = Theme;
    window.Jian.Pjax = Pjax;
    window.Jian.Sidebar = Sidebar;

    // 页面加载时自动初始化主题/侧栏
    const _jianInit = () => { Theme.init(); Sidebar.init(); };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', _jianInit);
    } else {
        _jianInit();
    }

    // 全局侧栏展开/收起/关闭（含移动端抽屉）
    (function(){
      if (window.__jianSidebarToggleBound) return;
      window.__jianSidebarToggleBound = true;

      function ensureBackdrop(){
        if(!document.body) return null;
        let bd = document.querySelector('.sidebar-backdrop');
        if(!bd){
          bd = document.createElement('div');
          bd.className = 'sidebar-backdrop';
          document.body.appendChild(bd);
        }
        return bd;
      }
      if(document.body) ensureBackdrop();
      else document.addEventListener('DOMContentLoaded', ensureBackdrop);

      document.addEventListener('click', function(e){
        const toggle = e.target.closest('#sidebar-toggle');
        if (toggle) {
          if (window.Jian && Jian.Sidebar && Jian.Sidebar.toggleCollapse) Jian.Sidebar.toggleCollapse();
          else document.body.classList.toggle('sidebar-collapsed');
          return;
        }
        const close = e.target.closest('#sidebar-close, .sidebar-backdrop');
        if (close) {
          if (window.Jian && Jian.Sidebar && Jian.Sidebar.isMobile && Jian.Sidebar.isMobile()) {
            Jian.Sidebar.closeMobile();
          } else {
            // 桌面端：折叠为 icon-only
            document.body.classList.add('sidebar-collapsed');
            localStorage.setItem('jian-sidebar-collapsed', '1');
          }
          return;
        }
        // 移动端点击导航链接后关闭浮层（回到 icon-only）
        if (document.body.classList.contains('sidebar-mobile-open')) {
          const navLink = e.target.closest('.sidebar-nav a[href]');
          if (navLink && !navLink.closest('.has-sub > a')) {
            if (window.Jian && Jian.Sidebar && Jian.Sidebar.closeMobile) Jian.Sidebar.closeMobile();
            else { document.body.classList.remove('sidebar-mobile-open'); document.body.classList.add('sidebar-collapsed'); }
          }
        }
      });
    })();

    // 折叠态：点击/悬停头像打开用户菜单
    (function(){
      function getUserDropdown(avatar){
        const user = avatar.closest('.sidebar-user');
        return user ? user.querySelector('.dropdown') : null;
      }
      document.addEventListener('click', (e)=>{
        const avatar = e.target.closest('.sidebar-avatar');
        if(!avatar || !document.body.classList.contains('sidebar-collapsed')) return;
        const dd = getUserDropdown(avatar);
        if(!dd) return;
        e.preventDefault(); e.stopPropagation();
        const wasOpen = dd.classList.contains('active');
        document.querySelectorAll('.dropdown.active').forEach(d=>d.classList.remove('active'));
        if(!wasOpen) dd.classList.add('active');
      });
      document.addEventListener('mouseenter', (e)=>{
        const avatar = e.target.closest && e.target.closest('.sidebar-avatar');
        if(!avatar || !document.body.classList.contains('sidebar-collapsed')) return;
        const dd = getUserDropdown(avatar);
        if(dd) dd.classList.add('hover-intent-open');
      }, true);
      document.addEventListener('mouseleave', (e)=>{
        const avatar = e.target.closest && e.target.closest('.sidebar-avatar');
        if(!avatar || !document.body.classList.contains('sidebar-collapsed')) return;
        const dd = getUserDropdown(avatar);
        if(dd) dd.classList.remove('hover-intent-open');
      }, true);
    })();

    // Dialog 增强
    (function(){
      function getDialog(el){ return el && el.closest ? el.closest('dialog') : el; }
      function boolAttr(el, name, def=true){
        const v = el.getAttribute(name);
        if(v == null) return def;
        return !(v === 'false' || v === '0' || v === 'no');
      }
      function getOpts(dialog){
        return {
          closable: boolAttr(dialog, 'data-dialog-closable', true),
          fullscreenable: boolAttr(dialog, 'data-dialog-fullscreenable', true),
          dockable: boolAttr(dialog, 'data-dialog-dockable', true),
          mode: dialog.getAttribute('data-dialog-mode') || localStorage.getItem('jian-dialog-default-mode') || 'normal' // normal | fullscreen | docked
        };
      }
      function clearDialog(dialog){
        if(!dialog) return;
        dialog.querySelectorAll('input, textarea, select').forEach(f=>{
          if(f.type==='checkbox' || f.type==='radio'){ f.checked = !!f.defaultChecked; }
          else if(f.tagName === 'SELECT') { f.value = f.querySelector('option[selected]')?.value ?? (f.options[0]?.value ?? ''); }
          else { f.value = f.defaultValue ?? ''; }
        });
      }
      function applyMode(dialog, mode){
        dialog.classList.remove('dialog-fullscreen','dialog-docked-right');
        if(mode === 'fullscreen') dialog.classList.add('dialog-fullscreen');
        if(mode === 'docked' || mode === 'dock-right') dialog.classList.add('dialog-docked-right');
      }
      function enhance(dialog){
        if(!dialog || dialog.__jianDialogEnhanced) return;
        dialog.__jianDialogEnhanced = true;
        const opts = getOpts(dialog);
        const header = dialog.querySelector('.dialog-header');
        if(header && !header.querySelector('.dialog-actions')){
          const actions = document.createElement('div');
          actions.className = 'dialog-actions';
          let html = '';
          if(opts.dockable) html += `<button type="button" class="btn bg-clear" data-dialog-action="dock" title="固定到右侧"><i class="bi bi-layout-sidebar-inset-reverse"></i></button>`;
          if(opts.fullscreenable) html += `<button type="button" class="btn bg-clear" data-dialog-action="fullscreen" title="全屏"><i class="bi bi-arrows-fullscreen"></i></button>`;
          if(opts.closable) html += `<button type="button" class="btn bg-clear" data-dialog-action="close" title="关闭"><i class="bi bi-x-lg"></i></button>`;
          actions.innerHTML = html;
          const existingClose = Array.from(header.querySelectorAll('button')).find(b=>b.textContent.includes('×') || b.querySelector('.bi-x-lg'));
          if(existingClose && opts.closable){ existingClose.replaceWith(actions); }
          else if(existingClose && !opts.closable){ existingClose.remove(); header.appendChild(actions); }
          else { header.appendChild(actions); }
        }
        // 默认模式：打开时应用
        if(!dialog.__jianDialogPatched){
          dialog.__jianDialogPatched = true;
          const origShow = dialog.showModal.bind(dialog);
          const origShowModeless = dialog.show ? dialog.show.bind(dialog) : null;
          dialog.showModal = function(){
            applyMode(dialog, getOpts(dialog).mode);
            return origShow();
          };
          if(origShowModeless){
            dialog.show = function(){
              applyMode(dialog, getOpts(dialog).mode);
              return origShowModeless();
            };
          }
        }
      }
      function toggleFullscreen(dialog){
        dialog = getDialog(dialog); if(!dialog) return;
        if(!boolAttr(dialog,'data-dialog-fullscreenable',true)) return;
        dialog.classList.toggle('dialog-fullscreen');
        if(dialog.classList.contains('dialog-fullscreen')) dialog.classList.remove('dialog-docked-right');
      }
      function toggleDock(dialog){
        dialog = getDialog(dialog); if(!dialog) return;
        if(!boolAttr(dialog,'data-dialog-dockable',true)) return;
        dialog.classList.toggle('dialog-docked-right');
        if(dialog.classList.contains('dialog-docked-right')) dialog.classList.remove('dialog-fullscreen');
      }
      function closeDialog(dialog, opts={}){
        dialog = getDialog(dialog); if(!dialog) return;
        if(opts.reset) clearDialog(dialog);
        dialog.close();
      }
      function cancelDialog(dialog){
        closeDialog(dialog, {reset:true});
      }
      function nextPage(dialog){
        dialog = getDialog(dialog); if(!dialog) return;
        const pages = Array.from(dialog.querySelectorAll('.dialog-page'));
        if(!pages.length) return;
        let idx = pages.findIndex(p=>p.classList.contains('active'));
        if(idx < 0) idx = 0;
        pages[idx].classList.remove('active');
        pages[Math.min(idx+1, pages.length-1)].classList.add('active');
      }
      function prevPage(dialog){
        dialog = getDialog(dialog); if(!dialog) return;
        const pages = Array.from(dialog.querySelectorAll('.dialog-page'));
        if(!pages.length) return;
        let idx = pages.findIndex(p=>p.classList.contains('active'));
        if(idx < 0) idx = 0;
        pages[idx].classList.remove('active');
        pages[Math.max(idx-1, 0)].classList.add('active');
      }
      document.addEventListener('click', (e)=>{
        // 点击遮罩（dialog 本体）关闭
        const dlg = e.target;
        if (dlg && dlg.tagName === 'DIALOG' && dlg.classList.contains('dialog') && dlg.open) {
          const r = dlg.getBoundingClientRect();
          const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
          if (!inside) {
            const opts = getOpts(dlg);
            if (opts.closable) closeDialog(dlg, {reset:false});
            return;
          }
        }

        const btn = e.target.closest('[data-dialog-action]');
        if(!btn) return;
        const dialog = getDialog(btn);
        const action = btn.getAttribute('data-dialog-action');
        if(action==='close') closeDialog(dialog, {reset:false});
        if(action==='cancel') cancelDialog(dialog);
        if(action==='fullscreen') toggleFullscreen(dialog);
        if(action==='dock') toggleDock(dialog);
        if(action==='next') nextPage(dialog);
        if(action==='prev') prevPage(dialog);
      });
      function scan(){ document.querySelectorAll('dialog.dialog').forEach(enhance); }
      window.__jianDialogScan = scan;
      document.addEventListener('DOMContentLoaded', scan);
      window.addEventListener('load', scan);
      document.addEventListener('pjax:loaded', ()=>setTimeout(scan,0));
      function setDefaultMode(mode){
        const m = (mode==='fullscreen'||mode==='docked'||mode==='dock-right') ? mode : 'normal';
        localStorage.setItem('jian-dialog-default-mode', m);
        return m;
      }
      function getDefaultMode(){ return localStorage.getItem('jian-dialog-default-mode') || 'normal'; }
      window.Jian.Dialog = Object.assign(window.Jian.Dialog||{}, { enhance, toggleFullscreen, toggleDock, close: closeDialog, cancel: cancelDialog, nextPage, prevPage, clear: clearDialog, applyMode, getOpts, setDefaultMode, getDefaultMode });
    })();

    // 自定义 tooltip（替代浏览器原生 title）    // 自定义 tooltip（替代浏览器原生 title）
    (function(){
      let tip=null, timer=null;
      function ensure(){
        if(tip) return tip;
        tip=document.createElement('div');
        tip.className='jian-tooltip';
        document.body.appendChild(tip);
        return tip;
      }
      function show(el){
        const text = el.getAttribute('data-tooltip');
        if(!text) return;
        // sidebar tooltip 由 CSS 处理
        if(el.closest('.sidebar-nav')) return;
        const collapsed = document.body.classList.contains('sidebar-collapsed');
        const inSidebar = !!el.closest('.sidebar-nav');
        const sidebar = el.closest('.sidebar');
        const mode = sidebar ? (sidebar.dataset.mode || 'accordion') : 'accordion';
        // 折叠+手风琴模式：飞出菜单已展示名称/文字，不重复显示 tooltip
        if(inSidebar && collapsed && mode !== 'grouped'){
          if(el.closest('.sidebar-nav-item.has-sub') && !el.closest('.sidebar-submenu')) return;
          if(el.closest('.sidebar-submenu')) return;
        }
        // 展开态下侧栏文字已可见，不重复提示（除非是单项分组）
        if(inSidebar && !collapsed){
          const sub = el.closest('.sidebar-submenu');
          if(sub){
            const items = sub.querySelectorAll('.sidebar-nav-item');
            if(items.length !== 1) return; // 只有单项分组时才在展开态提示
          } else {
            return;
          }
        }
        const t=ensure();
        t.textContent=text;
        t.style.display='block';
        const r=el.getBoundingClientRect();
        // 默认显示在右侧
        t.style.left = (r.right + 10) + 'px';
        t.style.top = (r.top + r.height/2) + 'px';
        t.style.transform='translateY(-50%)';
        // 如果右侧放不下，放上方
        requestAnimationFrame(()=>{
          const tr=t.getBoundingClientRect();
          if(tr.right > window.innerWidth-8){
            t.style.left = (r.left + r.width/2) + 'px';
            t.style.top = (r.top - 8) + 'px';
            t.style.transform='translate(-50%, -100%)';
          }
        });
      }
      function hide(){ if(tip) tip.style.display='none'; clearTimeout(timer); }
      document.addEventListener('mouseover', (e)=>{
        const el=e.target.closest('[data-tooltip]');
        if(!el){ hide(); return; }
        // 单项分组/折叠侧栏场景更有意义；但统一支持
        clearTimeout(timer);
        timer=setTimeout(()=>show(el), 120);
      });
      document.addEventListener('mouseout', (e)=>{
        const el=e.target.closest('[data-tooltip]');
        if(!el) return;
        hide();
      });
      document.addEventListener('scroll', hide, true);
    })();

    // Hover Intent（三角区）- 仅用于 hover/水平飞出模式；点击模式不接管
    (function(){
      window.Jian = window.Jian || {};
      const cfg = (window.Jian.HoverIntent = Object.assign({
        openDelay: 140,      // 正常打开延时
        closeDelay: 220,     // 离开后关闭延时（给滑向面板时间）
        blockOpenDelay: 320, // 遇到同级阻塞时延时
        blockFollowDelay: 260
      }, window.Jian.HoverIntent || {}));
      const points = [];
      function record(x,y){ points.push({x,y,t:Date.now()}); if(points.length>3) points.shift(); }
      document.addEventListener('mousemove', (e)=>{ record(e.clientX, e.clientY); }, {passive:true});
      function prevPoint(){ return points.length >= 2 ? points[points.length-2] : (points[0] || {x:0,y:0}); }
      function lastPoint(){ return points[points.length-1] || {x:0,y:0}; }
      function getPanel(trigger){
        return trigger.querySelector(':scope > .sidebar-submenu') || trigger.querySelector(':scope > .dropdown-content') || trigger.querySelector('.dropdown-content') || trigger.querySelector('.sidebar-submenu');
      }
      function isHoverMode(trigger){
        if(trigger.classList.contains('has-sub') && trigger.closest('.sidebar-nav')) {
          const sidebar = trigger.closest('.sidebar');
          const collapsed = document.body.classList.contains('sidebar-collapsed');
          const mode = sidebar ? (sidebar.dataset.mode || 'accordion') : 'accordion';
          return collapsed && mode !== 'grouped';
        }
        if(trigger.classList.contains('dropdown') || trigger.classList.contains('dropdown-submenu')) return trigger.classList.contains('hover');
        return false;
      }
      function panelDirection(trigger, panel){
        const tr = trigger.getBoundingClientRect();
        const r = panel.getBoundingClientRect();
        if(r.left >= tr.right - 8) return 'right';
        if(r.right <= tr.left + 8) return 'left';
        if(r.top >= tr.bottom - 8) return 'down';
        return 'up';
      }
      function movingTowardPanel(trigger, panel){
        const prev = prevPoint(); const curr = lastPoint();
        const dx = curr.x - prev.x, dy = curr.y - prev.y;
        if(Math.abs(dx) < 1 && Math.abs(dy) < 1) return false;
        const dir = panelDirection(trigger, panel);
        const r = panel.getBoundingClientRect();
        let tx, ty;
        if(dir === 'right'){ tx = r.left; ty = Math.max(r.top, Math.min(r.bottom, curr.y)); }
        else if(dir === 'left'){ tx = r.right; ty = Math.max(r.top, Math.min(r.bottom, curr.y)); }
        else if(dir === 'down'){ tx = Math.max(r.left, Math.min(r.right, curr.x)); ty = r.top; }
        else { tx = Math.max(r.left, Math.min(r.right, curr.x)); ty = r.bottom; }
        const dot = dx*(tx-curr.x) + dy*(ty-curr.y);
        if(dir === 'right') return dx > 2 && dot > 0;
        if(dir === 'left') return dx < -2 && dot > 0;
        if(dir === 'down') return dy > 2 && dot > 0;
        return dy < -2 && dot > 0;
      }
      function pointInRect(x,y,r){ return x>=r.left && x<=r.right && y>=r.top && y<=r.bottom; }

      function bind(trigger){
        if(!trigger||trigger.__hoverIntentBound) return;
        const panel = getPanel(trigger);
        if(!panel) return;
        // 对 dropdown/submenu 只接管 hover 变体；sidebar has-sub 动态判断（折叠/模式可能变化）
        if((trigger.classList.contains('dropdown') || trigger.classList.contains('dropdown-submenu')) && !trigger.classList.contains('hover')) return;
        trigger.__hoverIntentBound = true;
        let openTimer=null, closeTimer=null, tracking=false;
        const clear = ()=>{ clearTimeout(openTimer); openTimer=null; clearTimeout(closeTimer); closeTimer=null; if(tracking){ document.removeEventListener('mousemove', onMove, true); tracking=false; } };
        const openNow = ()=>{
          const parent = trigger.parentElement;
          if(parent){ Array.from(parent.children).forEach(sib=>{ if(sib!==trigger && sib.classList && sib.classList.contains('hover-intent-open')) sib.classList.remove('hover-intent-open'); }); }
          trigger.classList.add('hover-intent-open');
        };
        const closeNow = ()=>{ clear(); trigger.classList.remove('hover-intent-open'); };
        function onMove(){
          if(!trigger.classList.contains('hover-intent-open')) { clear(); return; }
          const curr = lastPoint(); const pr = panel.getBoundingClientRect(); const tr = trigger.getBoundingClientRect();
          if(pointInRect(curr.x,curr.y,pr) || pointInRect(curr.x,curr.y,tr)) return;
          if(movingTowardPanel(trigger, panel)) return;
          closeNow();
        }
        trigger.addEventListener('mouseenter', ()=>{
          if(!isHoverMode(trigger)) return;
          const siblings = trigger.parentElement ? Array.from(trigger.parentElement.children) : [];
          const blocking = siblings.find(sib=>{ if(sib===trigger||!sib.classList||!sib.classList.contains('hover-intent-open')) return false; const p=getPanel(sib); return p && movingTowardPanel(sib,p); });
          clearTimeout(openTimer);
          const localOpen = Number(trigger.getAttribute('data-hover-open-delay'));
          const localBlock = Number(trigger.getAttribute('data-hover-block-delay'));
          const openDelay = Number.isFinite(localOpen) ? localOpen : cfg.openDelay;
          const blockDelay = Number.isFinite(localBlock) ? localBlock : cfg.blockOpenDelay;
          openTimer = setTimeout(()=>{ if(!blocking) openNow(); else { openTimer=setTimeout(()=>openNow(), cfg.blockFollowDelay); } }, blocking ? blockDelay : openDelay);
        });
        trigger.addEventListener('mouseleave', ()=>{
          clearTimeout(openTimer); openTimer=null;
          if(!isHoverMode(trigger)) { closeNow(); return; }
          if(!trigger.classList.contains('hover-intent-open')) return;
          if(!tracking){ tracking=true; document.addEventListener('mousemove', onMove, true); }
          const localClose = Number(trigger.getAttribute('data-hover-close-delay'));
          const closeDelay = Number.isFinite(localClose) ? localClose : cfg.closeDelay;
          clearTimeout(closeTimer); closeTimer=setTimeout(onMove, closeDelay);
        });
        panel.addEventListener('mouseenter', ()=>{ clearTimeout(closeTimer); openNow(); });
        panel.addEventListener('mouseleave', ()=>{ if(!tracking){ tracking=true; document.addEventListener('mousemove', onMove, true); } clearTimeout(closeTimer); closeTimer=setTimeout(onMove, Math.max(80, Math.floor(cfg.closeDelay * 0.6))); });
      }
      function scan(){
        document.querySelectorAll('.sidebar-nav-item.has-sub').forEach(bind);
        document.querySelectorAll('.dropdown.hover, .dropdown-submenu.hover').forEach(bind);
      }
      window.__jianHoverIntentScan = scan;
      document.addEventListener('DOMContentLoaded', scan);
      window.addEventListener('load', scan);
      document.addEventListener('pjax:loaded', ()=>setTimeout(scan, 0));
    })();


    // PJAX 后清理残留 hover/active 状态（避免替换后的组件显示为已展开）
    document.addEventListener('pjax:loaded', function(){
      document.querySelectorAll('.hover-intent-open').forEach(function(el){ el.classList.remove('hover-intent-open'); });
      document.querySelectorAll('.dropdown.active, .dropdown-submenu.active').forEach(function(el){ el.classList.remove('active'); });
      // 重新扫描被替换区域的组件（header/main-content）
      try { window.__jianHoverIntentScan && window.__jianHoverIntentScan(); } catch(_){}
      try { window.__jianDialogScan && window.__jianDialogScan(); } catch(_){}
      // 重新同步主题/颜色选择器的 active 状态（header 被替换后）
      if (window.Jian && Jian.Theme) {
        try {
          const mode = localStorage.getItem('jian-theme-mode') || 'auto';
          const color = localStorage.getItem('jian-theme-color');
          const text = localStorage.getItem('jian-theme-text');
          Jian.Theme.applyMode && Jian.Theme.applyMode(mode);
          if (color && Jian.Theme.setColor) Jian.Theme.setColor(color, text || undefined);
        } catch(_){}
      }
    });

    // 触屏：hover 下拉在触摸时按“悬停/点击展开”处理（不直接触发按钮动作）
    document.addEventListener('touchstart', function(e){
      const subTrigger = e.target.closest('.dropdown-submenu.hover > .dropdown-item, .dropdown-submenu.hover > [data-dropdown-trigger]');
      const ddTrigger = e.target.closest('.dropdown.hover > .btn, .dropdown.hover > a, .dropdown.hover > button, .dropdown.hover > [data-dropdown-trigger]');
      const trigger = subTrigger || ddTrigger;
      if(!trigger) return;
      const container = subTrigger ? trigger.closest('.dropdown-submenu.hover') : trigger.closest('.dropdown.hover');
      if(!container) return;
      const isOpen = container.classList.contains('hover-intent-open') || container.classList.contains('active');
      if(!isOpen){
        e.preventDefault();
        const parent = container.parentElement;
        if(parent){
          Array.from(parent.children).forEach(sib=>{
            if(sib===container || !sib.classList) return;
            if(sib.matches && sib.matches('.dropdown.hover,.dropdown-submenu.hover')){
              sib.classList.remove('hover-intent-open','active');
            }
          });
        }
        // 关闭其它顶层 hover 下拉
        document.querySelectorAll('.dropdown.hover.hover-intent-open, .dropdown.hover.active').forEach(d=>{ if(d!==container && !d.contains(container)) d.classList.remove('hover-intent-open','active'); });
        container.classList.add('hover-intent-open','active');
      } else {
        if(!e.target.closest('.dropdown-content')){
          e.preventDefault();
          container.classList.remove('hover-intent-open','active');
        }
      }
    }, {passive:false});
    document.addEventListener('touchstart', function(e){
      if(e.target.closest && (e.target.closest('.dropdown.hover') || e.target.closest('.dropdown-submenu.hover'))) return;
      document.querySelectorAll('.dropdown.hover.hover-intent-open, .dropdown.hover.active, .dropdown-submenu.hover.hover-intent-open, .dropdown-submenu.hover.active')
        .forEach(d=>d.classList.remove('hover-intent-open','active'));
    }, {passive:true});

    // Segmented 分段选择器
    document.addEventListener('click', function(e){
      const item = e.target.closest('.segmented-item');
      if(!item) return;
      const seg = item.closest('.segmented');
      if(!seg) return;
      seg.querySelectorAll('.segmented-item').forEach(i=>i.classList.remove('active'));
      item.classList.add('active');
      // 可选：控制面板 data-segment-target / data-segment-value
      const target = seg.getAttribute('data-segment-target');
      const value = item.getAttribute('data-segment-value');
      if(target && value){
        document.querySelectorAll(`[data-segment-panel="${target}"]`).forEach(p=>{
          p.style.display = (p.getAttribute('data-segment-value') === value) ? '' : 'none';
        });
      }
    });

    // 下拉菜单点击切换（支持嵌套）
    document.addEventListener('click', (e) => {
        const subTrigger = e.target.closest('.dropdown-submenu > .dropdown-item, .dropdown-submenu > [data-dropdown-trigger]');
        const trigger = e.target.closest('.dropdown > .btn, .dropdown > a, .dropdown > button, .dropdown > [data-dropdown-trigger]');
        const dropdown = e.target.closest('.dropdown');
        const submenu = e.target.closest('.dropdown-submenu');

        // 嵌套子菜单触发
        if (subTrigger && submenu && submenu.contains(subTrigger)) {
            const panel = submenu.querySelector(':scope > .dropdown-content');
            if (panel) {
                e.preventDefault();
                e.stopPropagation();
                const wasOpen = submenu.classList.contains('active');
                // 只关闭同级子菜单
                const parent = submenu.parentElement;
                if (parent) parent.querySelectorAll(':scope > .dropdown-submenu.active').forEach(d => d.classList.remove('active'));
                if (!wasOpen) submenu.classList.add('active');
                return;
            }
        }

        // 顶层下拉触发器
        if (trigger && dropdown && trigger.parentElement === dropdown) {
            e.preventDefault();
            const wasOpen = dropdown.classList.contains('active');
            document.querySelectorAll('.dropdown.active').forEach(d => d.classList.remove('active'));
            document.querySelectorAll('.dropdown-submenu.active').forEach(d => d.classList.remove('active'));
            if (!wasOpen) dropdown.classList.add('active');
            return;
        }

        // 点击菜单项：关闭（除非该项是子菜单触发器）
        if (dropdown && e.target.closest('.dropdown-content')) {
            const item = e.target.closest('.dropdown-item');
            if (item && item.parentElement && item.parentElement.classList.contains('dropdown-submenu')) return;
            document.querySelectorAll('.dropdown.active').forEach(d => d.classList.remove('active'));
            document.querySelectorAll('.dropdown-submenu.active').forEach(d => d.classList.remove('active'));
            return;
        }

        // 点击外部：关闭
        if (!dropdown) {
            document.querySelectorAll('.dropdown.active').forEach(d => d.classList.remove('active'));
            document.querySelectorAll('.dropdown-submenu.active').forEach(d => d.classList.remove('active'));
        }
    });

    // Dropdown/弹出面板：显示时自动调整到视口内
    (function(){
      function getVisiblePanels(root){
        const scope = root && root.querySelectorAll ? root : document;
        const panels = [];
        scope.querySelectorAll('.dropdown-content, .sidebar-submenu').forEach(p=>{
          if(getComputedStyle(p).display !== 'none') panels.push(p);
        });
        // 也检查 root 自身
        if(root && root.matches && root.matches('.dropdown-content, .sidebar-submenu') && getComputedStyle(root).display !== 'none') panels.push(root);
        return panels;
      }

      function reposition(panel){
        if(!panel || getComputedStyle(panel).display === 'none') return;
        // 仅处理浮层（absolute/fixed）
        const pos = getComputedStyle(panel).position;
        if(pos !== 'absolute' && pos !== 'fixed') return;
        panel.style.marginLeft = '';
        panel.style.marginTop = '';
        panel.style.maxHeight = '';
        panel.style.overflowY = '';
        const vw = window.innerWidth || document.documentElement.clientWidth;
        const vh = window.innerHeight || document.documentElement.clientHeight;
        const pad = 8;
        let r = panel.getBoundingClientRect();
        let dx = 0, dy = 0;

        // 非 sidebar 内的 dropdown：尽量避开 sidebar
        const inSidebar = !!panel.closest('.sidebar');
        if (!inSidebar) {
          const sidebar = document.querySelector('.sidebar');
          if (sidebar) {
            const sb = sidebar.getBoundingClientRect();
            const mobileOpen = document.body.classList.contains('sidebar-mobile-open');
            // 仅在 sidebar 实际占据布局/可见区域时避让（移动端浮层打开时也避让）
            const sbVisible = sb.width > 0 && (mobileOpen || getComputedStyle(sidebar).display !== 'none');
            if (sbVisible) {
              const overlaps = !(r.right <= sb.left || r.left >= sb.right || r.bottom <= sb.top || r.top >= sb.bottom);
              if (overlaps) {
                // 优先往 sidebar 右侧/外侧挪
                if (sb.right < vw - r.width - pad) dx += (sb.right + pad - r.left);
                else if (sb.left - r.width - pad > pad) dx += (sb.left - pad - r.right);
              }
            }
          }
        }

        if (r.right + dx > vw - pad) dx += (vw - pad - (r.right + dx));
        if (r.left + dx < pad) dx += (pad - (r.left + dx));
        if (r.bottom + dy > vh - pad) dy += (vh - pad - (r.bottom + dy));
        if (r.top + dy < pad) dy += (pad - (r.top + dy));
        if (dx) panel.style.marginLeft = dx + 'px';
        if (dy) panel.style.marginTop = dy + 'px';
        r = panel.getBoundingClientRect();
        if (r.height > vh - pad * 2) {
          panel.style.maxHeight = Math.max(120, vh - pad * 2) + 'px';
          panel.style.overflowY = 'auto';
          r = panel.getBoundingClientRect();
          if (r.bottom > vh - pad) panel.style.marginTop = ((parseFloat(panel.style.marginTop)||0) + (vh - pad - r.bottom)) + 'px';
          if (r.top < pad) panel.style.marginTop = ((parseFloat(panel.style.marginTop)||0) + (pad - r.top)) + 'px';
        }
      }

      function repositionAll(){ getVisiblePanels(document).forEach(reposition); }

      // class 变化时重算（hover-intent-open/active/open）
      const obs = new MutationObserver((mutations)=>{
        let needs = false;
        for(const m of mutations){
          if(m.type === 'attributes' && m.attributeName === 'class'){
            const t = m.target;
            if(t.classList && (t.classList.contains('hover-intent-open') || t.classList.contains('active') || t.classList.contains('open') || t.classList.contains('dropdown') || t.classList.contains('dropdown-submenu') || t.classList.contains('has-sub'))){
              needs = true; break;
            }
          }
        }
        if(needs) requestAnimationFrame(repositionAll);
      });
      if(document.body) obs.observe(document.body, {subtree:true, attributes:true, attributeFilter:['class']});
      else document.addEventListener('DOMContentLoaded', ()=>obs.observe(document.body, {subtree:true, attributes:true, attributeFilter:['class']}));

      window.addEventListener('resize', repositionAll);
      document.addEventListener('pjax:loaded', ()=>setTimeout(repositionAll, 0));

      window.Jian = window.Jian || {};
      window.Jian.Dropdown = Object.assign(window.Jian.Dropdown || {}, { reposition, repositionAll });
    })();
})();

/* Optional hover prefetch for PJAX/navigation */
(function(){
  var J = window.Jian = window.Jian || {};
  if (J.prefetch && J.prefetch.__installed) return;
  var seen = Object.create(null);
  function canPrefetch(url){
    try {
      if (!url) return false;
      if (navigator.connection && (navigator.connection.saveData || /2g/.test(String(navigator.connection.effectiveType||'')))) return false;
      var u = new URL(url, location.origin);
      if (u.origin !== location.origin) return false;
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
      if (u.pathname === location.pathname && u.search === location.search) return false;
      if (u.hash && u.pathname === location.pathname && u.search === location.search) return false;
      return u;
    } catch(e) { return false; }
  }
  function run(url){
    var u = canPrefetch(url); if (!u) return;
    var key = u.pathname + u.search;
    if (seen[key]) return; seen[key] = 1;
    var l = document.createElement('link');
    l.rel = 'prefetch'; l.as = 'document'; l.href = key;
    l.onerror = function(){}; (document.head||document.documentElement).appendChild(l);
  }
  function bind(opts){
    opts = opts || {};
    if (bind.__bound) return bind.__bound;
    var delay = typeof opts.delay === 'number' ? opts.delay : 65;
    var timer = null, last = null;
    function schedule(a){ clearTimeout(timer); last = a; timer = setTimeout(function(){ if(last) run(last.href || last.getAttribute('href')); }, delay); }
    function onOver(e){ var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if(!a) return; if (a.target && a.target !== '_self') return; if (a.hasAttribute('download')) return; schedule(a); }
    function onDown(e){ var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if(!a) return; run(a.href); }
    function onTouch(e){ var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if(!a) return; run(a.href); }
    document.addEventListener('mouseover', onOver, {passive:true});
    document.addEventListener('mousedown', onDown, {passive:true});
    document.addEventListener('touchstart', onTouch, {passive:true});
    bind.__bound = {off:function(){ document.removeEventListener('mouseover', onOver); document.removeEventListener('mousedown', onDown); document.removeEventListener('touchstart', onTouch); bind.__bound=null; }};
    return bind.__bound;
  }
  J.prefetch = run; J.prefetch.bind = bind; J.prefetch.__installed = true;
})();

/* Optional sidebar a11y sync */
(function(){
  var J = window.Jian = window.Jian || {};
  if (J.__sidebarA11yInstalled) return; J.__sidebarA11yInstalled = true;
  function isMobile(){ return window.innerWidth <= 1024; }
  function sync(){
    var toggle = document.getElementById('sidebar-toggle');
    var sidebar = document.getElementById('site-sidebar') || document.querySelector('.sidebar');
    if(!toggle || !sidebar) return;
    var mobile = isMobile();
    var mobileOpen = document.body.classList.contains('sidebar-mobile-open');
    var collapsed = document.body.classList.contains('sidebar-collapsed');
    var expanded = mobile ? mobileOpen : !collapsed;
    toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    if (!toggle.getAttribute('aria-label')) toggle.setAttribute('aria-label', expanded ? '收起侧栏' : '展开侧栏');
    toggle.setAttribute('aria-controls', sidebar.id || 'site-sidebar');
    if (!sidebar.id) sidebar.id = 'site-sidebar';
    sidebar.setAttribute('aria-hidden', (mobile && !mobileOpen) ? 'true' : 'false');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();
  document.addEventListener('click', function(e){ if (e.target.closest && e.target.closest('#sidebar-toggle,#sidebar-close,.sidebar-backdrop')) setTimeout(sync,0); }, true);
  document.addEventListener('keydown', function(e){ if ((e.key==='Escape'||e.key==='Esc') && document.body.classList.contains('sidebar-mobile-open')) { document.body.classList.remove('sidebar-mobile-open'); document.body.classList.add('sidebar-collapsed'); setTimeout(sync,0); } });
  try { new MutationObserver(sync).observe(document.body, {attributes:true, attributeFilter:['class']}); } catch(e) {}
  window.addEventListener('resize', sync);
})();
