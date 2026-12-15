// Display only the photographed areas of the scans. Keep the source files intact.
window.PlayerPhotos = (() => {
  function layout(item, thumbnail) {
    let parts = item.frame || [[0, 0, item.width, item.height]];
    // Small JPEGs blend the surrounding paper into the outermost pixels.
    // Leave edges that join two scans flush with the original file boundary.
    if (thumbnail && item.frame) {
      parts = parts.map(([x, y, w, h, adjacent]) => {
        const dx = x ? 4 : 0;
        const dy = y ? 4 : 0;
        return [x + dx, y + dy, w - dx - (x + w < item.width ? 4 : 0),
          h - dy - (y + h < item.height ? 4 : 0), adjacent];
      });
    }
    const width = parts[0][2];
    const height = parts.reduce((sum, part) => sum + part[3], 0);
    return { parts, width, height };
  }

  function frame(item, src, alt, image) {
    const { parts, width, height } = layout(item, src === item.thumb);
    const view = document.createElement('span');
    view.className = 'player-photo';
    view.style.setProperty('--photo-ratio', width / height);
    let top = 0;
    for (const [left, y, w, h, adjacent] of parts) {
      const piece = document.createElement('span');
      piece.className = 'player-piece';
      piece.style.top = `${100 * top / height}%`;
      piece.style.bottom = `${100 * (height - top - h) / height}%`;
      const img = !adjacent && image ? image : document.createElement('img');
      img.alt = adjacent ? '' : alt;
      if (!image) img.loading = 'lazy';
      img.draggable = false;
      img.src = adjacent ? src.replace(/wing-[\d-]+\.jpg$/, `wing-${adjacent}.jpg`) : src;
      img.style.cssText = `left:${-100 * left / w}%;top:${-100 * y / h}%;width:${100 * item.width / w}%;height:${100 * item.height / h}%`;
      piece.append(img);
      view.append(piece);
      top += h;
    }
    return view;
  }

  function makeBackdrop(view) {
    const backdrop = view.cloneNode(true);
    backdrop.querySelector('[id]')?.removeAttribute('id');
    backdrop.classList.add('player-backdrop');
    backdrop.setAttribute('aria-hidden', 'true');
    return backdrop;
  }

  function preview(item, alt) {
    const box = document.createElement('span');
    box.className = 'player-preview';
    const view = frame(item, item.thumb, alt);
    box.append(view, makeBackdrop(view));
    return box.outerHTML;
  }

  function show(image, item, alt, detail = false) {
    const parent = image.closest('.player-photo') || image;
    const slot = parent.parentElement;
    const view = frame(item, detail ? item.image : item.thumb, alt, image);
    if (parent === image) slot.prepend(view);
    else parent.replaceWith(view);
    if (!detail) {
      slot.querySelector('.player-backdrop')?.remove();
      slot.append(makeBackdrop(view));
    }
    return view;
  }

  return { preview, show };
})();
