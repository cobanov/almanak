/*
  The landing page's behaviour.

  This lives in a file rather than inline because the site ships a strict
  Content-Security-Policy with `script-src 'self'`, which refuses inline
  script. An inline block still appears in the DOM when it is refused, so the
  failure is silent: the page looks right and simply does nothing.
*/
// Hand interaction to the embedded app only once it is asked for, so the
  // page stays scrollable past it.
  var frame = document.querySelector('.gate-frame')
  var veil = document.querySelector('.gate-veil')
  if (frame && veil) {
    veil.addEventListener('click', function () {
      // Below 768 the frame is a preview: dragging a scrubber inside a phone
      // -width iframe is not something anyone can do, so the demo opens on its
      // own instead of becoming interactive in place.
      if (window.matchMedia('(max-width: 767px)').matches) {
        location.href = './app/?demo=1'
        return
      }
      frame.classList.add('live')
      var f = frame.querySelector('iframe')
      if (f) f.focus()
    })
  }

  /*
    Dropping an archive here starts it immediately.

    A File cannot travel in a URL, so it is parked in IndexedDB and collected by
    the app on the other side of the navigation. Both pages are the same origin,
    so they share the database. Nothing is uploaded: this is the browser handing
    a file to itself.
  */
  (function () {
    var drop = document.getElementById('drop')
    var picker = document.getElementById('dropFile')
    if (!drop) return

    var label = drop.querySelector('.drop-text strong')
    var hint = drop.querySelector('.drop-text small')

    /*
      The page carries both languages at once, so anything the script writes
      has to arrive as a pair as well. Writing one language as plain text would
      strand the target in whatever language was showing when it was written,
      and the toggle would stop reaching it.
    */
    function pair(el, en, tr) {
      el.textContent = ''
      var a = document.createElement('span')
      a.lang = 'en'
      a.textContent = en
      var b = document.createElement('span')
      b.lang = 'tr'
      b.textContent = tr
      el.appendChild(a)
      el.appendChild(b)
    }

    function say(en, tr, enDetail, trDetail, state) {
      pair(label, en, tr)
      pair(hint, enDetail, trDetail)
      drop.classList.remove('over', 'error', 'busy')
      if (state) drop.classList.add(state)
    }

    function reset() {
      setTimeout(function () {
        say(
          'Drop your archive here', 'Arşivini buraya bırak',
          'the ZIP from X, or the unzipped folder', "X'ten gelen ZIP ya da açılmış klasör"
        )
      }, 3200)
    }

    function park(value) {
      return new Promise(function (resolve, reject) {
        var open = indexedDB.open('almanak-handoff', 1)
        open.onupgradeneeded = function () {
          if (!open.result.objectStoreNames.contains('pending')) {
            open.result.createObjectStore('pending')
          }
        }
        open.onerror = function () { reject(open.error) }
        open.onsuccess = function () {
          var db = open.result
          var tx = db.transaction('pending', 'readwrite')
          tx.objectStore('pending').put(value, 'archive')
          tx.oncomplete = function () { db.close(); resolve() }
          tx.onerror = function () { db.close(); reject(tx.error) }
        }
      })
    }

    function start(value, name) {
      say(
        'Opening ' + name, name + ' açılıyor',
        'reading it in your browser', 'tarayıcının içinde okunuyor',
        'busy'
      )
      park(value).then(function () {
        location.href = './app/?handoff=1'
      }).catch(function () {
        // Storage blocked, private window, or quota. The app can still take a
        // drop directly, so send them there rather than dead-ending.
        say(
          'Could not hand it over', 'Devredilemedi',
          'opening the app so you can drop it there', 'uygulama açılıyor, oraya bırakabilirsin',
          'error'
        )
        setTimeout(function () { location.href = './app/' }, 1200)
      })
    }

    drop.addEventListener('click', function () {
      if (window.showDirectoryPicker) {
        window.showDirectoryPicker({ mode: 'read' }).then(function (handle) {
          start({ kind: 'directory', handle: handle, label: handle.name }, handle.name)
        }).catch(function () { /* the picker was dismissed */ })
      } else {
        picker.click()
      }
    })

    picker.addEventListener('change', function () {
      var file = picker.files && picker.files[0]
      if (file) start({ kind: 'zip', file: file }, file.name)
    })

    ;['dragenter', 'dragover'].forEach(function (type) {
      drop.addEventListener(type, function (e) {
        e.preventDefault()
        drop.classList.add('over')
      })
    })
    ;['dragleave', 'dragend'].forEach(function (type) {
      drop.addEventListener(type, function () { drop.classList.remove('over') })
    })

    drop.addEventListener('drop', function (e) {
      e.preventDefault()
      drop.classList.remove('over')

      // Taken now: once this handler returns, the browser empties dataTransfer.
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]
      var items = e.dataTransfer && e.dataTransfer.items
      // A dropped folder arrives as a handle; a dropped export as a ZIP file.
      if (items && items.length && items[0].getAsFileSystemHandle) {
        items[0].getAsFileSystemHandle().then(function (handle) {
          if (handle && handle.kind === 'directory') {
            start({ kind: 'directory', handle: handle, label: handle.name }, handle.name)
            return
          }
          takeFile(file)
        }).catch(function () { takeFile(file) })
        return
      }
      takeFile(file)
    })

    function takeFile(file) {
      if (!file) {
        say(
          'That did not carry a file', 'Bunun içinde dosya yoktu',
          'drop the ZIP, or the unzipped folder', 'ZIP dosyasını ya da açılmış klasörü bırak',
          'error'
        )
        reset()
        return
      }
      if (!/\.zip$/i.test(file.name)) {
        say(
          'That is not an X export', 'Bu bir X arşivi değil',
          'drop the ZIP from X, or its unzipped folder', "X'ten gelen ZIP'i ya da açılmış halini bırak",
          'error'
        )
        reset()
        return
      }
      start({ kind: 'zip', file: file }, file.name)
    }

    // A file dropped anywhere else would otherwise be opened by the browser,
    // which looks like the page crashed.
    ;['dragover', 'drop'].forEach(function (type) {
      window.addEventListener(type, function (e) {
        if (!drop.contains(e.target)) e.preventDefault()
      })
    })
  })()

/*
  The bar above the masthead, for the other things on this domain.

  It comes back a month after it is closed, so it can mention something new
  without becoming furniture nobody sees.
*/
;(function () {
  var QUIET_DAYS = 30
  var bar = document.getElementById('promo')
  var close = document.getElementById('promoClose')
  if (!bar) return

  function dismissed() {
    try {
      var at = Number(localStorage.getItem('almanak-promo-closed') || 0)
      return at > 0 && Date.now() - at < QUIET_DAYS * 86400000
    } catch (e) {
      // Private window, or storage refused. Showing it is the safe answer.
      return false
    }
  }

  if (!dismissed()) {
    bar.hidden = false
    // Two frames, so the browser paints it closed before it opens. Setting
    // the class in the same frame skips the transition entirely.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { bar.classList.add('is-open') })
    })
  }

  if (close) {
    close.addEventListener('click', function () {
      bar.classList.remove('is-open')
      // Waiting on transitionend would strand the bar on screen for a reader
      // who asked for no motion: with the transition suppressed, the event
      // never fires.
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        bar.hidden = true
      } else {
        setTimeout(function () { bar.hidden = true }, 550)
      }
      try {
        localStorage.setItem('almanak-promo-closed', String(Date.now()))
      } catch (e) {
        // Closing it for this visit is still right; it simply returns later.
      }
    })
  }
})()

/*
  The language button.

  It wears the code of the language it would switch to, so it reads as a
  destination rather than as a status light. The choice sticks in
  localStorage, where lang-boot.js picks it up on the next visit before
  anything is painted.
*/
;(function () {
  var toggle = document.getElementById('langToggle')
  if (!toggle) return

  function current() {
    return document.documentElement.getAttribute('data-lang') === 'tr' ? 'tr' : 'en'
  }

  function refresh() {
    toggle.textContent = current() === 'tr' ? 'EN' : 'TR'
  }

  refresh()

  toggle.addEventListener('click', function () {
    var next = current() === 'tr' ? 'en' : 'tr'
    document.documentElement.setAttribute('data-lang', next)
    document.documentElement.lang = next
    try {
      localStorage.setItem('lang', next)
    } catch (e) {
      // Storage refused. The switch still holds for this visit.
    }
    refresh()
  })
})()
