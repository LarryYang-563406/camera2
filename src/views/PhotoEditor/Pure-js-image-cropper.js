/*
Pure JS Image Cropper Component (no dependencies)
Filename: pure-js-image-cropper.js

Usage:
1) Include this script in page (module or script tag). Example using module:

<script type="module">
  import ImageCropper from './pure-js-image-cropper.js';

  const cropper = new ImageCropper(containerElement, {
    src: 'path/to/image.jpg',
    aspectRatio: null, // or 1, 16/9, etc
    minWidth: 40,
    minHeight: 40,
    outputWidth: 500, // optional output size
    outputHeight: 500,
    onCrop: (blobOrDataUrl) => { console.log('cropped'); }
  });

  // Methods:
  // cropper.rotate(90)
  // cropper.zoom(1.1)
  // cropper.getCroppedBlob().then(blob => ...)
  // cropper.destroy()
</script>

This file contains a single exported default class `ImageCropper`.
It creates DOM inside the provided container and manages all interactions:
- move image by dragging
- zoom with mouse wheel
- drag handles to resize crop box
- rotate, flip
- watermark text rendering on output
- export as Blob or DataURL (png/jpg) with quality

Note: this is a minimal, readable implementation to serve as a skeleton. You can extend it further.
*/

export default class ImageCropper {
  constructor(container, options = {}) {
    console.log('>>>JS ImageCropper container: ', container)
    console.log('>>>JS ImageCropper options: ', options)
    if (!container) throw new Error('container element is required');
    this.container = container;
    this.options = Object.assign({
      src: '',
      aspectRatio: null,
      minWidth: 40,
      minHeight: 40,
      outputWidth: null,
      outputHeight: null,
      borderStyle: '',
      handleStyle: '',
      watermark: null, // { text, font, opacity, x, y }
      onReady: null,
      onCrop: null,
      cropSize: null, // 畫面可設定的裁切框預設位置框高 { left: 50, top: 50, width: 200, height: 200 }
    }, options);

    this._initDOM();
    this._attachEvents();

    if (this.options.src) {
      this.load(this.options.src);
    }
  }

  // default state
  defaultImageState = {
    originalBlob: '',
    imgLoaded: false,
    imgNaturalWidth: 0,
    imgNaturalHeight: 0,
    // image transform
    translateX: 0,
    translateY: 0,
    scale: 1,
    rotate: 0, // degrees
    current_degree: 0,
    flipH: false,
    flipV: false,
    // crop box relative to wrapper (left, top, width, height)
    crop: this.cropSize,
  };

  /* ------------------- DOM and Style ------------------- */
  _initDOM() {
    console.log('>>>>> this.container: ', this.container)
    if (!this.container) {
      console.warn("ImageCropper: container not defined")
      return
    }
    // console.log('>>>>> this.container.container: ', this.container.container)
    if (!this.container.classList) {
      console.warn("ImageCropper: container has no classList")
      return
    }
    // clear container
    this.container.classList.add('js-image-cropper-container');
    this.container.style.position = this.container.style.position || 'relative';

    // create overlay structure
    const tpl = document.createElement('div');
    tpl.className = 'ic-root';
    tpl.innerHTML = `
      <div class="ic-canvas-wrap">
        <img class="ic-image" draggable="false" />
        <div class="ic-overlay">
          <div class="ic-mask ic-mask-top"></div>
          <div class="ic-mask ic-mask-left"></div>
          <div class="ic-crop-box">
            <div class="ic-handle ic-handle-nw" data-handle="nw"></div>
            <div class="ic-handle ic-handle-n" data-handle="n"></div>
            <div class="ic-handle ic-handle-ne" data-handle="ne"></div>
            <div class="ic-handle ic-handle-w" data-handle="w"></div>
            <div class="ic-handle ic-handle-e" data-handle="e"></div>
            <div class="ic-handle ic-handle-sw" data-handle="sw"></div>
            <div class="ic-handle ic-handle-s" data-handle="s"></div>
            <div class="ic-handle ic-handle-se" data-handle="se"></div>
          </div>
          <div class="ic-mask ic-mask-right"></div>
          <div class="ic-mask ic-mask-bottom"></div>
        </div>
      </div>
    `;

    this.container.appendChild(tpl);

    // references
    this.root = tpl;
    this.wrap = this.root.querySelector('.ic-canvas-wrap');
    this.img = this.root.querySelector('.ic-image');
    this.overlay = this.root.querySelector('.ic-overlay');
    this.cropBox = this.root.querySelector('.ic-crop-box');
    this.handles = Array.from(this.root.querySelectorAll('.ic-handle'));

    // default state
    this.state = Object.assign({}, this.defaultImageState)

    // inject minimal CSS
    this._injectStyles();
    console.log('>>>>> _initDOM done.')
  }

  _injectStyles() {
    if (document.getElementById('ic-default-styles')) return;
    const css = `
.ic-root {
  width:100%; height:100%; user-select:none; overflow:hidden; position:relative;
    display:flex;                /* center container */
  align-items:center;          /* vertical center */
  justify-content:center;      /* horizontal center */
}

.ic-canvas-wrap {
  position: relative;
  display: inline-block; /* shrink-wrap to content */
  overflow: hidden; /* remove width/height 100% */
  flex: 0 1 auto; /* 使wrap不佔整行寬*/
  width: fit-content;
  height: 100%;
}

.ic-image {
  display: block; /* remove default inline spacing */
  width: 100%;
  height: 100%;
  max-width: 100%; /* optional: keep it responsive */
  max-height: 100%; /* optional */
  transform-origin: center center;
  will-change: transform;
  cursor: pointer;
  object-fit: contain;
}

.ic-overlay{ position:absolute; inset:0; pointer-events:none; display: none;}

.ic-mask{ position:absolute; background:rgba(0,0,0,0.5); pointer-events:none;}

.ic-crop-box{ position:absolute; border:2px dashed #fff; box-sizing:border-box; pointer-events:auto; cursor: pointer; }

.ic-handle{ position:absolute; width:12px; height:12px; background:#fff; border:1px solid #333; box-sizing:border-box;}

.ic-handle-nw{ left:-6px; top:-6px; cursor:nwse-resize; }
.ic-handle-ne{ right:-6px; top:-6px; cursor:nesw-resize; }
.ic-handle-sw{ left:-6px; bottom:-6px; cursor:nesw-resize; }
.ic-handle-se{ right:-6px; bottom:-6px; cursor:nwse-resize; }
.ic-handle-n{ left:50%; top:-6px; transform:translateX(-50%); cursor:n-resize; }
.ic-handle-s{ left:50%; bottom:-6px; transform:translateX(-50%); cursor:s-resize; }
.ic-handle-w{ left:-6px; top:50%; transform:translateY(-50%); cursor:w-resize; }
.ic-handle-e{ right:-6px; top:50%; transform:translateY(-50%); cursor:e-resize; }

      `;
    const style = document.createElement('style');
    style.id = 'ic-default-styles';
    style.innerHTML = css;
    document.head.appendChild(style);
  }

  /* ------------------- Loading ------------------- */
  load(src) {
    console.log('>>>> load src:', src)
    console.log('>>>> load this.img:', this.img)
    return new Promise((resolve, reject) => {
      this.img.onload = () => {
        console.log('>>>> load onload:')
        this.state.originalBlob = src
        this.state.imgLoaded = true;
        this.state.imgNaturalWidth = this.img.naturalWidth;
        this.state.imgNaturalHeight = this.img.naturalHeight;
        this._resetImageAndCrop();
        this._render();
        if (this.options.onReady) this.options.onReady();
        this.overlay.style = `display: block ;`;

        // console.log('>>>>>>>>>  load  this', this)
        resolve();
      };
      this.img.onerror = (e) => reject(e);
      this.img.src = src;
    });
  }

  _resetImageAndCrop() {
    // 將wrap寬高設回同container

    const contRect = this.container.getBoundingClientRect();
    const wrapRect = this.wrap.getBoundingClientRect();
    // scale image to fit container
    const cw = contRect.width, ch = contRect.height;
    // const ww = wrapRect.width, wh = wrapRect.height;
    const iw = this.state.imgNaturalWidth, ih = this.state.imgNaturalHeight;
    const ratio = Math.min(cw / iw, ch / ih);
    this.state.scale = ratio;
    // center
    // this.state.translateX = (cw - iw * ratio) / 2;
    // this.state.translateY = (ch - ih * ratio) / 2;
    // default crop box: centered, half size
    // const defaultW = Math.min(Math.max(100, cw / 2), iw * ratio);
    // const defaultH = this.options.aspectRatio ? defaultW / this.options.aspectRatio : Math.min(Math.max(100, ch / 2), ih * ratio);
    
    // 如果沒有預設值則crop與wrap同大
    if(!this.state.crop) {
      this.state.crop = {
        left: 0,
        top: 0,
        width: cw,
        height: ch
      };
    }
  }

  // 更新位移
  // _update_translate() {
  //   // 選轉後須更新 translateX 和 translateY // 加上(新圖檔長寬 - 容器長寬)
  //   const wrapRect = this.container.getBoundingClientRect();
  //   const imgRect = this.img.getBoundingClientRect();
  //   const cw = wrapRect.width, ch = wrapRect.height;
  //   const iw = imgRect.width, ih = imgRect.height;
  //   // const ratio = Math.min(cw / iw, ch / ih);
  //   // this.state.scale = ratio;
  //   // center
  //   // this.state.translateX = (cw - iw) / 2;
  //   // this.state.translateY = (ch - ih) / 2;
  //   // console.log(`ratio:${ratio}`)
  //   console.log(`iw:${iw}, ih:${ih}`)
  //   console.log(`translateX:${this.state.translateX}, translateY:${this.state.translateY}`)
  // }

  /* ------------------- Events ------------------- */
  _attachEvents() {
    // pointer events for dragging image and crop handles
    this.handlePointerDown = this._onPointerDown.bind(this);
    this.handlePointerMove = this._onPointerMove.bind(this);
    this.handlePointerUp = this._onPointerUp.bind(this);
    this.handleWheel = this._onWheel.bind(this);

    this.root.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.root.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  _onPointerDown(e) {
    const target = e.target;
    // console.log('>>>>>_onPointerDown target: ', target)
    // this.handles//
    if (target === this.wrap) return
    e.preventDefault();
    const rect = this.wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // if pointer on handle
    const handle = target.closest && target.closest('.ic-handle');
    if (handle) {
      this._dragging = { type: 'handle', handle: handle.dataset.handle, startX: x, startY: y, origCrop: { ...this.state.crop } };
      return;
    }

    // if inside cropBox
    const cb = this.state.crop;
    if (x >= cb.left && x <= cb.left + cb.width && y >= cb.top && y <= cb.top + cb.height) {
      // start moving crop box
      this._dragging = { type: 'moveCrop', startX: x, startY: y, origCrop: { ...cb } };
      return;
    }

    // otherwise start dragging image
    this._dragging = { type: 'moveImage', startX: x, startY: y, origTranslate: { x: this.state.translateX, y: this.state.translateY } };
  }

  _onPointerMove(e) {
    if (!this._dragging) return;
    const rect = this.wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dX = x - this._dragging.startX;
    const dY = y - this._dragging.startY;

    if (this._dragging.type === 'moveImage') {
      this.state.translateX = this._dragging.origTranslate.x + dX;
      this.state.translateY = this._dragging.origTranslate.y + dY;
      this._render();
      return;
    }

    if (this._dragging.type === 'moveCrop') {
      const ox = this._dragging.origCrop.left + dX;
      const oy = this._dragging.origCrop.top + dY;
      this.state.crop.left = Math.max(0, Math.min(ox, this.wrap.clientWidth - this.state.crop.width));
      this.state.crop.top = Math.max(0, Math.min(oy, this.wrap.clientHeight - this.state.crop.height));
      this._renderOverlay();
      return;
    }

    if (this._dragging.type === 'handle') {
      this._resizeCropByHandle(this._dragging.handle, x, y);
      this._renderOverlay();
      return;
    }
  }

  _onPointerUp(/*e*/) {
    this._dragging = null;
  }

  _onWheel(e) {
    // zoom image under pointer
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1.05 : 0.95;
    this.zoom(delta, { x: e.clientX, y: e.clientY });
  }

  _resizeCropByHandle(handleName, x, y) {
    const c = this._dragging.origCrop;
    const minW = this.options.minWidth;
    const minH = this.options.minHeight;
    let left = c.left, top = c.top, width = c.width, height = c.height;
    const aspect = this.options.aspectRatio;

    // compute changes
    const dx = x - this._dragging.startX;
    const dy = y - this._dragging.startY;

    const apply = (l, t, w, h) => {
      // enforce min and boundaries
      w = Math.max(w, minW);
      h = Math.max(h, minH);
      if (aspect) { // enforce aspect
        if (w / h > aspect) { w = h * aspect; }
        else { h = w / aspect; }
      }
      l = Math.max(0, Math.min(l, this.wrap.clientWidth - w));
      t = Math.max(0, Math.min(t, this.wrap.clientHeight - h));
      this.state.crop.left = l; this.state.crop.top = t; this.state.crop.width = w; this.state.crop.height = h;
    };

    switch (handleName) {
      case 'nw':
        left = c.left + dx; top = c.top + dy; width = c.width - dx; height = c.height - dy; break;
      case 'ne':
        top = c.top + dy; width = c.width + dx; height = c.height - dy; break;
      case 'sw':
        left = c.left + dx; width = c.width - dx; height = c.height + dy; break;
      case 'se':
        width = c.width + dx; height = c.height + dy; break;
      case 'n':
        top = c.top + dy; height = c.height - dy; break;
      case 's':
        height = c.height + dy; break;
      case 'w':
        left = c.left + dx; width = c.width - dx; break;
      case 'e':
        width = c.width + dx; break;
    }

    apply(left, top, width, height);
  }

  /* ------------------- Render ------------------- */
  _render(fromInit = false) {
    // apply transform to image
    const t = this.state;
    const trans = `translate(${t.translateX}px, ${t.translateY}px) scale(${(t.flipH ? -1 : 1)}, ${(t.flipV ? -1 : 1)}) rotate(${t.rotate}deg)`;
    this.img.style.transform = trans;
    // size image to natural width*scale
    this.img.style.width = (t.imgNaturalWidth * t.scale) + 'px';
    this.img.style.height = (t.imgNaturalHeight * t.scale) + 'px';

    // render overlay masks & crop box
    this._renderOverlay();
  }

  _renderOverlay() {
    const cb = this.state.crop;
    // position crop box
    this.cropBox.style.left = cb.left + 'px';
    this.cropBox.style.top = cb.top + 'px';
    this.cropBox.style.width = cb.width + 'px';
    this.cropBox.style.height = cb.height + 'px';

    // masks (top, left, right, bottom) - compute sizes
    const W = this.wrap.clientWidth;
    const H = this.wrap.clientHeight;
    const top = this.root.querySelector('.ic-mask-top');
    const left = this.root.querySelector('.ic-mask-left');
    const right = this.root.querySelector('.ic-mask-right');
    const bottom = this.root.querySelector('.ic-mask-bottom');
    top.style.left = '0px'; top.style.top = '0px'; top.style.width = W + 'px'; top.style.height = cb.top + 'px';
    left.style.left = '0px'; left.style.top = cb.top + 'px'; left.style.width = cb.left + 'px'; left.style.height = cb.height + 'px';
    right.style.left = (cb.left + cb.width) + 'px'; right.style.top = cb.top + 'px'; right.style.width = (W - cb.left - cb.width) + 'px'; right.style.height = cb.height + 'px';
    bottom.style.left = '0px'; bottom.style.top = (cb.top + cb.height) + 'px'; bottom.style.width = W + 'px'; bottom.style.height = (H - cb.top - cb.height) + 'px';
  }



  /* ------------------- Public API ------------------- */
  // 旋轉(固定角度)
  rotate(deg) {
    this.state.current_degree += deg;
    this.state.rotate = this.state.current_degree % 360;
    // this.state.translateX = 0;
    // this.state.translateY = 0;
    this._render();
    this._update_translate();
  }

  // 旋轉(指定角度)
  rotate_spcific(deg) {
    this.state.current_degree = 0;
    this.state.rotate = deg % 360;
    // this.state.translateX = 0;
    // this.state.translateY = 0;
    this._render();
    this._update_translate();
  }

  // 翻轉
  flip(horizontal = true) {
    if (horizontal) this.state.flipH = !this.state.flipH; else this.state.flipV = !this.state.flipV;
    this._render();
  }

  // 縮放
  zoom(factor, { x = null, y = null } = {}) {
    // optional zoom around a point (screen coordinates)
    
    const prevScale = this.state.scale;
    const newScale = prevScale * factor;
    this.state.scale = Math.max(0.05, Math.min(newScale, 20));

    if (x !== null && y !== null) {
      // adjust translate so that zoom centers under (x,y)
      const rect = this.wrap.getBoundingClientRect();
      const imgWidth = this.state.imgNaturalWidth * this.state.scale;
      const imgHeight = this.state.imgNaturalHeight * this.state.scale;
      const cx = x - rect.left;
      const cy = y - rect.top;
      const dx = cx - this.state.translateX //+ rect.width / 2 - imgWidth / 2;
      const dy = cy - this.state.translateY //+ rect.height / 2 - imgHeight / 2;
      const ratio = this.state.scale / prevScale;
      this.state.translateX = cx - dx * ratio;
      this.state.translateY = cy - dy * ratio;
    }
    this._render();
  }

  // 設定浮水印文字
  setWatermark(opt) {
    this.options.watermark = Object.assign({}, this.options.watermark || {}, opt);
    console.log(this.options.watermark) // 變成物件屬性?
    console.log(this.options.watermark.text)
  }

  // 裁切取圖檔(設定回傳的格式, 圖檔品質)
  async getCroppedDataURL({ mime = 'image/png', quality = 1 } = {}) {
    const blob = await this.getCroppedBlob({ mime, quality });
    // convert to base64
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result); // Base64 string
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // 裁切取Blob // 須將來原圖檔也加上旋轉翻轉etc..的CSS
  async getCroppedBlob({ mime = 'image/png', quality = 1 } = {}) {
    if (!this.state.imgLoaded) return null;

    // create canvas with desired output size
    const crop = this.state.crop;
    const outW = this.options.outputWidth || Math.round(crop.width);
    const outH = this.options.outputHeight || Math.round(crop.height);
    const sW = crop.width / this.state.scale;
    const sH = crop.height / this.state.scale;

    const canvas = document.createElement('canvas');
    canvas.width = outW; canvas.height = outH;
    const ctx = canvas.getContext('2d');

    // draw background transparent
    ctx.clearRect(0, 0, outW, outH);

    // compute mapping from crop box -> source image coordinates
    // source image current display rectangle

    // const imgWidth = this.state.imgNaturalWidth * this.state.scale * (this.state.flipH?-1:1);
    // const imgHeight = this.state.imgNaturalHeight * this.state.scale * (this.state.flipV?-1:1);
    const imgWidth = this.state.imgNaturalWidth * this.state.scale;
    const imgHeight = this.state.imgNaturalHeight * this.state.scale;

    // Relationship: a pixel at screen position (crop.left + px, crop.top + py) maps to source image pixel
    // Compute sourceX, sourceY in natural image coordinates
    // inverse transform: screen -> image natural px

    // handle rotation by drawing into temp canvas when rotated
    if (this.state.rotate % 360 !== 0) {
      // simpler approach: create temp canvas with the transformed image then sample from it
      const temp = document.createElement('canvas');
      temp.width = Math.abs(imgWidth); temp.height = Math.abs(imgHeight);
      const tctx = temp.getContext('2d');

      const rad = this.state.rotate * Math.PI / 180;
      const rotatedWidth = Math.abs(this.state.imgNaturalWidth * this.state.scale * Math.cos(rad)) +
        Math.abs(this.state.imgNaturalHeight * this.state.scale * Math.sin(rad));
      const rotatedHeight = Math.abs(this.state.imgNaturalWidth * this.state.scale * Math.sin(rad)) +
        Math.abs(this.state.imgNaturalHeight * this.state.scale * Math.cos(rad));

      temp.width = rotatedWidth;
      temp.height = rotatedHeight;

      tctx.translate(temp.width / 2, temp.height / 2);
      tctx.rotate(rad);
      tctx.scale(this.state.flipH ? -1 : 1, this.state.flipV ? -1 : 1);

      // use natural width * scale and natural height * scale as before
      tctx.drawImage(
        this.img,
        -this.state.imgNaturalWidth * this.state.scale / 2,
        -this.state.imgNaturalHeight * this.state.scale / 2,
        this.state.imgNaturalWidth * this.state.scale,
        this.state.imgNaturalHeight * this.state.scale
      );
      tctx.restore();

      const wrapRect = this.wrap.getBoundingClientRect();
      const cw = wrapRect.width, ch = wrapRect.height;
      const imgLeft = this.state.translateX + cw / 2 - temp.width / 2;
      const imgTop = this.state.translateY + ch / 2 - temp.height / 2;

      let sx = (crop.left - imgLeft); // temp已經有使用scale縮放
      let sy = (crop.top - imgTop);

      // console.log(`this.state.scale:${this.state.scale}`)
      // console.log(`cw:${cw},ch:${ch}`)
      // console.log(`temp.width:${temp.width},temp.height:${temp.height}`)
      // console.log(`imgLeft:${imgLeft},imgTop:${imgTop}`)
      // console.log(`crop.left:${crop.left}, crop.top:${crop.top}`)
      // console.log(`translateX:${this.state.translateX}, translateY:${this.state.translateY}`)
      // console.log(`sx:${sx}, sy:${sy}`)

      // copy from temp to final canvas 
      ctx.drawImage(temp, sx, sy, crop.width, crop.height, 0, 0, outW, outH);

    } else {
      // no rotation: map directly
      const wrapRect = this.wrap.getBoundingClientRect();
      const cw = wrapRect.width, ch = wrapRect.height;
      const imgLeft = this.state.translateX + cw / 2 - this.state.imgNaturalWidth * this.state.scale / 2;
      const imgTop = this.state.translateY + ch / 2 - this.state.imgNaturalHeight * this.state.scale / 2;

      let sx = (crop.left - imgLeft) / this.state.scale;
      let sy = (crop.top - imgTop) / this.state.scale;

      // apply flips by scaling context
      ctx.save();

      // 使用scale翻轉後
      if (this.state.flipH) sx = this.state.imgNaturalWidth - sx - sW;
      if (this.state.flipV) sy = this.state.imgNaturalHeight - sy - sH;

      if (this.state.flipH || this.state.flipV) {
        ctx.translate(this.state.flipH ? outW : 0, this.state.flipV ? outH : 0);
        ctx.scale(this.state.flipH ? -1 : 1, this.state.flipV ? -1 : 1);
      }
      console.log(`crop.left:${crop.left}, crop.top:${crop.top}`)
      console.log(`translateX:${this.state.translateX}, translateY:${this.state.translateY}`)
      console.log(sx, sy, sW, sH, 0, 0, outW, outH)

      ctx.drawImage(this.img, sx, sy, sW, sH, 0, 0, outW, outH);
      ctx.restore();
    }

    // watermark
    if (this.options.watermark && this.options.watermark.text) {
      const w = this.options.watermark;
      ctx.save();
      ctx.globalAlpha = typeof w.opacity === 'number' ? w.opacity : 0.5;
      ctx.font = w.font || '20px sans-serif';
      ctx.fillStyle = w.color || 'rgba(255,255,255,0.8)';
      // basic positions: 'center', 'top-left', 'top-right', 'bottom-left', 'bottom-right'
      let px = outW / 2, py = outH / 2;
      switch ((w.position || 'center')) {
        case 'top-left': px = 20; py = 30; break;
        case 'top-right': px = outW - 20; py = 30; ctx.textAlign = 'right'; break;
        case 'bottom-left': px = 20; py = outH - 20; break;
        case 'bottom-right': px = outW - 20; py = outH - 20; ctx.textAlign = 'right'; break;
        default: ctx.textAlign = 'center'; break;
      }
      ctx.fillText(w.text, px, py);
      ctx.restore();
    }

    const blob = await new Promise(resolve => {
      try {
        // Not supported on very old iOS
        canvas.toBlob(
          b => resolve(b),
          mime,
          mime === 'image/png' ? undefined : quality,
        );
      } catch (err) {
        resolve(null);
      }
    });

    // If toBlob() worked → return
    if (blob) {
      console.log('>>>>return blob', blob)
      return blob;
    }

    // 2️. Fallback for old iOS or failures
    try {
      const res = await fetch(dataUrl);
      return await res.blob();
    } catch (err) {
      console.error("Fallback fetch(dataURL) failed:", err);
      throw err;
    }
  }


  // 裁切取Blob // X 來源圖片須將做過旋轉翻轉的圖檔重新讀入
  // async getCroppedBlob({ mime = 'image/png', quality = 1 } = {}) {
  //   if (!this.state.imgLoaded) return null;

  //   return new Promise(resolve => {
  //     console.log('>>>>>getCroppedBlob: 1')
  //     const img = new Image()
  //     let imageWidth
  //     let imageHeight
  //     img.onload = async () => {
  //       console.log('>>>>>getCroppedBlob: 3')
  //       // 1. 建立canvas元素
  //       const canvas = document.createElement('canvas')
  //       const ctx = canvas.getContext('2d')
  //       console.log('>>>>this.img: ', this.img)
  //       if (!ctx || !this.img || !this.cropBox) return

  //       // 2. 取得目前準備被裁切的圖檔大小
  //       imageWidth = img.naturalWidth
  //       imageHeight = img.naturalHeight
  //       console.log('原始寬度:', imageWidth)
  //       console.log('原始高度:', imageHeight)

  //       if (!imageWidth || !imageHeight) return

  //       // 3. img容器 在viewport的大小位置
  //       console.log('>>>>this.img: ', this.wrap)
  //       const showImageRect = this.img.getBoundingClientRect()
  //       console.log('>>>>showImageRect: ', showImageRect)

  //       // 4. cropBox區域 在viewport的大小位置
  //       console.log('>>>>this.cropBox: ', this.cropBox)
  //       const cropBoxRefRect = this.cropBox.getBoundingClientRect()
  //       console.log('>>>>cropBoxRefRect: ', cropBoxRefRect)

  //       // 5.
  //       // 計算 真實檔案大小 和 showImageRect 的比例
  //       const realAndShowWidthRatio = imageWidth / showImageRect.width
  //       const realAndShowHeightRatio = imageHeight / showImageRect.height
  //       // 計算 cropBox 在 imageRect 內的相對座標 換算成實際寬高
  //       const sx = (cropBoxRefRect.left - showImageRect.left) * realAndShowWidthRatio
  //       const sy = (cropBoxRefRect.top - showImageRect.top) * realAndShowHeightRatio
  //       const sw = cropBoxRefRect.width * realAndShowWidthRatio
  //       const sh = cropBoxRefRect.height * realAndShowHeightRatio

  //       // 設定畫布寬高 同 裁切後實際寬高
  //       canvas.width = sw
  //       canvas.height = sh

  //       // 擷取  畫面指定區域
  //       ctx.drawImage(
  //         this.img, // 原始影像
  //         sx, // 來源裁切區域（相對原始影像）
  //         sy,
  //         sw,
  //         sh,
  //         0, // 畫到新 canvas 的位置與大小
  //         0,
  //         sw,
  //         sh,
  //       )

  //       console.log('>>>>>getCroppedBlob: 4')
  //       // watermark
  //       // if (this.options.watermark && this.options.watermark.text) {
  //       //   const w = this.options.watermark;
  //       //   ctx.save();
  //       //   ctx.globalAlpha = typeof w.opacity === 'number' ? w.opacity : 0.5;
  //       //   ctx.font = w.font || '20px sans-serif';
  //       //   ctx.fillStyle = w.color || 'rgba(255,255,255,0.8)';
  //       //   // basic positions: 'center', 'top-left', 'top-right', 'bottom-left', 'bottom-right'
  //       //   let px = outW / 2, py = outH / 2;
  //       //   switch ((w.position || 'center')) {
  //       //     case 'top-left': px = 20; py = 30; break;
  //       //     case 'top-right': px = outW - 20; py = 30; ctx.textAlign = 'right'; break;
  //       //     case 'bottom-left': px = 20; py = outH - 20; break;
  //       //     case 'bottom-right': px = outW - 20; py = outH - 20; ctx.textAlign = 'right'; break;
  //       //     default: ctx.textAlign = 'center'; break;
  //       //   }
  //       //   ctx.fillText(w.text, px, py);
  //       //   ctx.restore();
  //       // }

  //       const blob = await new Promise(resolve => {
  //         try {
  //           // Not supported on very old iOS
  //           canvas.toBlob(
  //             b => resolve(b),
  //             mime,
  //             mime === 'image/png' ? undefined : quality,
  //           );
  //         } catch (err) {
  //           console.log('>>>>>getCroppedBlob blob error')
  //           resolve(null);
  //         }
  //       });
  //       console.log('>>>>>getCroppedBlob: 5')
  //       // await new Promise(r => setTimeout(() => { console.log('setTimeout'); r() }, 2000))

  //       // If toBlob() worked → return
  //       if (blob) {
  //         console.log('>>>>>getCroppedBlob: 6 blob', blob)
  //         return resolve(blob);
  //       }

  //       // 2️. Fallback for old iOS or failures
  //       try {
  //         const res = await fetch(dataUrl);
  //         const blob = await res.blob();
  //         return resolve(blob)
  //       } catch (err) {
  //         console.error("Fallback fetch(dataURL) failed:", err);
  //         throw err;
  //       }

  //     }
  //     console.log('>>>>>getCroppedBlob: 2')
  //     img.src = this.options.src
  //   })
  // }


  // 載入圖檔
  setImageSrc(src) {
    this.options.src = src
    if (this.options.src) {
      this.load(this.options.src);
    }
  }

  // 清除圖檔
  removeImageSrc() {
    console.log('>>>JS removeImageSrc')
    this.options.src = ""
    this.img.removeAttribute('src');
    this.img.removeAttribute('style');
    // 隱藏裁切框 
    this.overlay.removeAttribute('style');
    // 清除originalBlob
    this.state = Object.assign({}, this.defaultImageState);
  }

  // 重置圖檔和裁切框
  resetImage() {
    let src = this.state.originalBlob // 取回改變前的原圖
    this.state = Object.assign({}, this.defaultImageState); // 取回預設狀態
    this.load(src)
  }

  //TODO
  // 裁切框長寬不大於圖檔容器長寬 => 繼續拖拉另一端會繼續變長

  //TODO
  // 浮水印設定()

  // TODO
  // 裁切框的拖拉圖示不被遮蓋並擴大點選範圍

  // TODO
  // 翻轉後裁切框失敗

  // TODO
  // 讀取同一檔案會保有原本的state

  // TODO
  // 確認是否跟隨父曾縮放能功能正常

  // TODO
  // ZOOM 縮放中心點跑掉

  // TODO
  // 是否能設定裁切框不超過img框

  /* ------------------- Helpers ------------------- */
  destroy() {
    // remove listeners and DOM
    this.root.remove();
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    this.root.removeEventListener('pointerdown', this._onPointerDown);
    this.root.removeEventListener('wheel', this._onWheel);
  }

}

