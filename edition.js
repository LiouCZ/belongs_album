// Read the same grouped works as the archive, preserving the post's own order.
window.BelongsEdition = (() => {
  const root = document.querySelector('#latestIssue');
  const strip = document.querySelector('#issueStrip');
  const years = document.querySelector('#archiveYears');
  let current;
  let index = 0;

  function latest(articles, groups) {
    const byWork = new Map();
    for (const group of groups) {
      if (group.releaseType !== 'regular' || !group.image) continue;
      for (const item of group.items) if (item.workId) byWork.set(item.workId, group);
    }
    const dated = [...articles].map(datedGroup).filter(Boolean).sort((a, b) => b.key - a.key);
    for (const { group: article } of dated) {
      const pieces = (article.works || []).map(work => ({ work, group: byWork.get(work.id) }))
        .filter(({ group }) => group && group.articleId === article.id);
      if (pieces.length) return { article, pieces };
    }
    return null;
  }

  function show(next) {
    const count = current.pieces.length;
    index = (next + count) % count;
    const { group, work } = current.pieces[index];
    const copy = workCopy(group);
    const photo = root.querySelector('.issue-photo img');
    photo.src = group.image;
    photo.alt = t('查看 {title}', { title: copy.title });
    root.querySelector('#issueTitle').textContent = copy.title;
    const description = work.description
      ? translatedWork(work, 'description', work.description) : copy.caption;
    root.querySelector('#issueDescription').innerHTML = window.BelongsReading.format(description, {
      id: work.id, language: language(), source: work.description || copy.sourceCaption, trustedSpecs: true,
    }).html;
    root.querySelector('#issueNumber').textContent = [index + 1, count].map(n => String(n).padStart(2, '0')).join('  /  ');
    for (const [i, button] of Array.from(strip.children).entries()) {
      button.setAttribute('aria-pressed', String(i === index));
    }
    const selected = strip.children[index];
    strip.scrollLeft = selected.offsetLeft - (strip.clientWidth - selected.offsetWidth) / 2;
  }

  function refresh() {
    document.querySelector('#archiveTitle').textContent = t('时间档案');
    if (!current) return;
    const { article, pieces } = current;
    root.querySelector('#issueDate').textContent = `${t('最新发售')}   /   ${displayDate(article.date)}`;
    root.querySelector('#archiveJump').textContent = `${t('时间档案')} ↓`;
    root.querySelector('#issueTheme').textContent = articleTheme(article).replace(/^—+|—+$/g, '').trim() || t('常规发售');
    root.querySelector('#issueDetail').textContent = `${t('作品详情')} →`;
    root.querySelector('#issueArticle').textContent = t('查看整篇图文 ↗');
    root.querySelector('[data-step="-1"]').setAttribute('aria-label', t('上一件'));
    root.querySelector('[data-step="1"]').setAttribute('aria-label', t('下一件'));
    root.querySelector('.issue-turn').hidden = strip.hidden = pieces.length < 2;
    strip.innerHTML = pieces.map(({ group }, i) =>
      `<button type="button" data-piece="${i}"><img src="${escapeHtml(group.thumb)}" alt="${escapeHtml(workCopy(group).title)}" loading="lazy"></button>`
    ).join('');
    show(index);
  }

  function init() {
    current = latest(state.articles.values(), state.groups);
    years.addEventListener('click', event => {
      const button = event.target.closest('[data-archive-year]');
      if (!button) return;
      els.yearFilter.value = button.dataset.archiveYear;
      els.yearFilter.dispatchEvent(new Event('change'));
    });
    root.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.step) show(index + Number(button.dataset.step));
      else if (button.dataset.piece) show(Number(button.dataset.piece));
      else if (button.id === 'issueArticle') openArticle(current.article.id);
      else openDetail(current.pieces[index].group);
    });
    refresh();
  }

  function sync() {
    const hide = !current || state.releaseType !== 'regular' || state.view !== 'grid';
    if (root.hidden !== hide) {
      const before = els.albumMain.getBoundingClientRect().top;
      root.hidden = hide;
      // Keep the archive controls in place when switching modes below the cover.
      if (window.scrollY > 0 && before < innerHeight) window.scrollBy(0, els.albumMain.getBoundingClientRect().top - before);
    }
    for (const button of years.children) button.setAttribute('aria-pressed', String(button.dataset.archiveYear === state.year));
  }

  function renderYears(values) {
    years.innerHTML = ['all', ...values].map(year =>
      `<button type="button" data-archive-year="${escapeHtml(year)}">${escapeHtml(year === 'all' ? t('全部年份') : year)}</button>`
    ).join('');
  }

  function related(group) {
    const stories = window.BELONGS_STORIES || [];
    const source = stories.find(story => group.items.some(item => story.sourceIds.includes(item.id)));
    const motifs = [[/雏翼|羽翼/, '羽翼'], [/马首/, '马'], [/十字/, '十字、光与希望'], [/沙漏/, '沙漏与时间'], [/蛇/, '蛇与守护'], [/鹰/, '鹰']];
    const motif = motifs.find(([pattern]) => pattern.test(group.title));
    const story = source || (motif && stories.find(entry => entry.title === motif[1]));
    const link = document.querySelector('#detailStory');
    link.hidden = !story;
    if (!story) return;
    const title = field => window.BelongsI18n?.content('stories', story.id, field, story.title) ?? story.title;
    const yearly = title(`title:${story.year}`);
    link.textContent = `${t('相关手记')}  ·  ${yearly === story.title ? title('title') : yearly} ↗`;
    link.href = `brand-story.html?${new URLSearchParams({ lang: language(), story: story.key })}`;
  }

  return { init, sync, refresh, related, renderYears, latest };
})();
