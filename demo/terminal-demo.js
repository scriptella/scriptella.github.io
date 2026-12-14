// Each stage owns its opening screen. Event times use the scenario clock.
export function createTerminalDemo(container, stages, { title = 'Terminal', speed = 1, autoplay = false } = {}) {
    if (!Array.isArray(stages) || !stages.length) throw new TypeError('Provide at least one stage')
    const rates = [0.5, 1, 2, 4]
    if (!rates.includes(speed)) throw new RangeError('Speed must be 0.5, 1, 2 or 4')

    function milliseconds(value, field) {
        if (!Number.isFinite(value) || value < 0) {
            throw new RangeError(field + ' must be a nonnegative finite number of milliseconds')
        }
        return value
    }

    stages.forEach((stage, i) => {
        const field = 'stages[' + i + ']'
        let total = milliseconds(stage.hold === undefined ? 900 : stage.hold, field + '.hold')
        for (const [j, event] of (stage.output ?? []).entries()) {
            total += milliseconds(event.after === undefined ? 0 : event.after, field + '.output[' + j + '].after')
        }
        milliseconds(total, field + ' total duration')
    })

    const doc = container.ownerDocument
    const reducedMotion = doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)')
    function element(tag, parent, className, text = '') {
        const node = doc.createElement(tag)
        node.className = className
        node.textContent = text
        parent.append(node)
        return node
    }

    const root = element('section', container, 'terminal-demo')
    root.setAttribute('aria-label', title)
    const frame = element('div', root, 'td-window')
    const header = element('div', frame, 'td-header')
    element('span', header, 'td-lights').setAttribute('aria-hidden', 'true')
    element('span', header, 'td-title', title)
    const body = element('div', frame, 'td-body')
    body.tabIndex = 0
    body.setAttribute('role', 'region')
    body.setAttribute('aria-label', 'Scrollable terminal output')
    const transcript = element('div', body, 'td-transcript')
    const input = element('div', body, 'td-input')
    const command = element('span', input, 'td-command')
    element('span', input, 'td-cursor').setAttribute('aria-hidden', 'true')
    const controls = element('div', root, 'td-controls')
    function button(label, click) {
        const node = element('button', controls, '', label)
        node.type = 'button'
        node.onclick = () => {
            cancelAutoplay()
            click()
        }
        return node
    }
    const back = button('Back', () => seek(index - 1))
    const toggle = button('Play', () => playing ? pause() : play())
    const next = button('Next', () => seek(index + 1))
    button('Restart', restart)
    const speedLabel = element('label', controls, '', 'Speed ')
    const select = element('select', speedLabel, '')
    for (const rate of rates) element('option', select, '', rate + '×').value = rate
    select.value = speed
    select.onchange = () => {
        cancelAutoplay()
        setSpeed(Number(select.value))
    }
    controls.addEventListener('pointerdown', cancelAutoplay)
    controls.addEventListener('focusin', cancelAutoplay)
    const indicator = element('span', controls, 'td-stage')
    indicator.setAttribute('role', 'status')

    let index = 0, elapsed = 0, anchor = 0, eventIndex = 0
    let playing = false, finished = false, disposed = false
    let timer, characters, interval, events, duration, lastOutput
    let autoplayObserver, autoplayTimer
    let inViewport = false, resumeOnVisible = false
    const autoplayThreshold = 0.25

    function cancelAutoplay() {
        if (!autoplayObserver) return
        clearTimeout(autoplayTimer)
        autoplayObserver.disconnect()
        autoplayObserver = undefined
        reducedMotion.removeEventListener('change', updateAutoplay)
    }

    function updateAutoplay() {
        clearTimeout(autoplayTimer)
        if (!autoplayObserver || !inViewport || doc.hidden || reducedMotion.matches) return
        autoplayTimer = setTimeout(() => {
            const entries = autoplayObserver.takeRecords()
            if (entries.length) inViewport = entries.at(-1).intersectionRatio >= autoplayThreshold
            if (!inViewport || doc.hidden || reducedMotion.matches) return
            play()
        }, 750)
    }

    function onVisibilityChange() {
        if (doc.hidden) {
            if (playing) {
                pause()
                resumeOnVisible = true
            }
        } else if (resumeOnVisible) {
            play()
        }
        updateAutoplay()
    }

    function line(text, color) {
        const node = element('div', transcript, 'td-line', text)
        if (['success', 'warning', 'error', 'muted'].includes(color)) node.dataset.color = color
        return node
    }

    function loadStage(target) {
        index = target
        const stage = stages[index]
        elapsed = eventIndex = 0
        finished = false
        transcript.replaceChildren()
        for (const text of stage.screen ?? []) line(text)
        lastOutput = transcript.lastElementChild
        input.hidden = false
        characters = Array.from(stage.command ?? '')
        interval = stage.type === false || reducedMotion.matches ? 0 : 55
        duration = interval * characters.length
        events = (stage.output ?? []).map(event => {
            duration += event.after ?? 0
            return { ...event, at: duration }
        })
        duration += stage.hold ?? 900
        indicator.textContent = 'Stage ' + (index + 1) + '/' + stages.length + ' · ' + stage.name
        back.disabled = index === 0
        next.disabled = index === stages.length - 1
        render(true)
    }

    function render(opening = false) {
        const follow = opening || body.scrollTop + body.clientHeight >= body.scrollHeight - 2
        const count = interval ? Math.floor(elapsed / interval) : characters.length
        if (!input.hidden) {
            const text = (stages[index].prompt ?? '$ ') + characters.slice(0, count).join('')
            if (count < characters.length) {
                command.textContent = text
            } else {
                if (characters.length) {
                    line(text)
                    lastOutput = null
                }
                command.textContent = ''
                input.hidden = true
            }
        }
        while (eventIndex < events.length && events[eventIndex].at <= elapsed) {
            const event = events[eventIndex++]
            if (event.replace) lastOutput?.remove()
            lastOutput = line(event.text, event.color)
        }
        if (follow) body.scrollTop = body.scrollHeight
    }

    function advanceClock() {
        const now = performance.now()
        elapsed = Math.min(duration, elapsed + (now - anchor) * speed)
        anchor = now
    }

    function tick() {
        advanceClock()
        render()
        if (elapsed >= duration) {
            if (index === stages.length - 1) {
                finished = true
                playing = false
                toggle.textContent = 'Replay'
                return
            }
            loadStage(index + 1)
            anchor = performance.now()
        }
        const typingEnd = interval * characters.length
        const nextTime = elapsed < typingEnd ? (Math.floor(elapsed / interval) + 1) * interval
            : events[eventIndex]?.at ?? duration
        // Browsers store timeout delays as signed 32-bit milliseconds.
        const delay = Math.min(2 ** 31 - 1, (nextTime - elapsed) / speed)
        timer = setTimeout(tick, delay)
    }

    function play() {
        cancelAutoplay()
        if (disposed || playing) return
        if (doc.hidden) {
            resumeOnVisible = true
            return
        }
        resumeOnVisible = false
        if (finished) loadStage(0)
        playing = true
        toggle.textContent = 'Pause'
        anchor = performance.now()
        tick()
    }

    function pause() {
        cancelAutoplay()
        resumeOnVisible = false
        if (!playing) return
        clearTimeout(timer)
        advanceClock()
        render()
        playing = false
        toggle.textContent = 'Play'
    }

    function seek(target) {
        if (disposed || !Number.isInteger(target) || target < 0 || target >= stages.length) return
        pause()
        loadStage(target)
        toggle.textContent = 'Play'
    }

    function restart() {
        seek(0)
        play()
    }

    function setSpeed(rate) {
        if (!rates.includes(rate)) throw new RangeError('Speed must be 0.5, 1, 2 or 4')
        if (disposed) return
        if (playing) {
            clearTimeout(timer)
            advanceClock()
        }
        speed = rate
        select.value = rate
        if (playing) tick()
    }

    function destroy() {
        cancelAutoplay()
        doc.removeEventListener('visibilitychange', onVisibilityChange)
        clearTimeout(timer)
        disposed = true
        playing = false
        root.remove()
    }

    loadStage(0)
    doc.addEventListener('visibilitychange', onVisibilityChange)
    if (autoplay && !reducedMotion.matches && doc.defaultView.IntersectionObserver) {
        autoplayObserver = new doc.defaultView.IntersectionObserver(entries => {
            inViewport = entries.at(-1).intersectionRatio >= autoplayThreshold
            updateAutoplay()
        }, { threshold: autoplayThreshold })
        autoplayObserver.observe(frame)
        reducedMotion.addEventListener('change', updateAutoplay)
    }
    return { play, pause, seek, restart, setSpeed, destroy }
}
