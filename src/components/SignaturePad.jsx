import React, { useRef, useEffect } from 'react'

const SignaturePad = ({ onSignatureChange }) => {
  const canvasRef = useRef(null)
  const onSignatureChangeRef = useRef(onSignatureChange)
  const drawingRef = useRef(false)
  const hasStrokeRef = useRef(false)
  const lastWidthPxRef = useRef(0)
  const lastPointRef = useRef(null)
  const lastWidthRef = useRef(4.5)

  useEffect(() => {
    onSignatureChangeRef.current = onSignatureChange
  }, [onSignatureChange])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const setupCtx = (ctx, ratio) => {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.strokeStyle = '#111111'
      ctx.lineWidth = 4.5
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
    }
    const resizeCanvas = () => {
      const rect = canvas.parentElement.getBoundingClientRect()
      const cssWidth = Math.round(rect.width)
      if (!cssWidth) return
      // 모바일 주소창 높이 변화 등 가로 폭이 그대로인 resize에서는 서명을 유지한다.
      if (lastWidthPxRef.current === cssWidth && canvas.width > 0) return

      const previousSnapshot = hasStrokeRef.current ? canvas.toDataURL('image/png') : ''
      const ratio = window.devicePixelRatio || 1
      lastWidthPxRef.current = cssWidth
      canvas.width = cssWidth * ratio
      canvas.height = 200 * ratio
      canvas.style.width = '100%'
      canvas.style.height = '200px'
      const ctx = canvas.getContext('2d')
      setupCtx(ctx, ratio)

      if (previousSnapshot) {
        const img = new Image()
        img.onload = () => {
          ctx.drawImage(img, 0, 0, cssWidth, 200)
          onSignatureChangeRef.current?.(canvas.toDataURL('image/png'))
        }
        img.src = previousSnapshot
      }
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)
    return () => window.removeEventListener('resize', resizeCanvas)
  }, [])

  const getPos = (e) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    }
  }

  const startDrawing = (e) => {
    e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.setPointerCapture?.(e.pointerId)
    drawingRef.current = true
    hasStrokeRef.current = true
    const ctx = canvas.getContext('2d')
    const pos = getPos(e)
    lastPointRef.current = pos
    lastWidthRef.current = e.pointerType === 'pen' && e.pressure > 0 ? 2.5 + (e.pressure * 4.5) : 4.5
    ctx.beginPath()
    ctx.lineWidth = lastWidthRef.current
    ctx.moveTo(pos.x, pos.y)
    ctx.lineTo(pos.x, pos.y)
    ctx.stroke()
  }

  const draw = (e) => {
    if (!drawingRef.current || !lastPointRef.current) return
    e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const pos = getPos(e)
    const distance = Math.hypot(pos.x - lastPointRef.current.x, pos.y - lastPointRef.current.y)
    const targetWidth = e.pointerType === 'pen' && e.pressure > 0
      ? 2.5 + (e.pressure * 4.5)
      : Math.max(2.4, 6.2 - (distance * 0.28))
    const width = (lastWidthRef.current * 0.65) + (targetWidth * 0.35)
    ctx.beginPath()
    ctx.lineWidth = width
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y)
    ctx.lineTo(pos.x, pos.y)
    ctx.stroke()
    lastPointRef.current = pos
    lastWidthRef.current = width
  }

  const stopDrawing = (e) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    lastPointRef.current = null
    const canvas = canvasRef.current
    if (canvas) {
      if (e?.pointerId !== undefined && canvas.hasPointerCapture?.(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId)
      }
      onSignatureChange(canvas.toDataURL('image/png'))
    }
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      const w = canvas.width / (window.devicePixelRatio || 1)
      const h = canvas.height / (window.devicePixelRatio || 1)
      ctx.clearRect(0, 0, w, h)
    }
    drawingRef.current = false
    hasStrokeRef.current = false
    lastPointRef.current = null
    onSignatureChange('')
  }

  return (
    <div className="form-group" style={{ position: 'relative' }}>
      <div className="signature-pad-header">
        <span className="signature-pad-label">
          [전자서명] 아래 영역에 손가락/터치로 서명을 직접 그려주세요.
        </span>
        <button
          type="button"
          className="btn-clear signature-clear-btn"
          onClick={clearCanvas}
          aria-label="서명 지우기"
        >
          지우기 <i className="ph-bold ph-eraser" aria-hidden="true"></i>
        </button>
      </div>

      <canvas
        ref={canvasRef}
        className="signature-pad"
        aria-label="전자서명 입력 영역"
        style={{
          border: '2px dashed rgba(16, 185, 129, 0.4)',
          backgroundColor: '#ffffff',
          transition: 'all 0.3s ease',
          touchAction: 'none'
        }}
        onPointerDown={startDrawing}
        onPointerMove={draw}
        onPointerUp={stopDrawing}
        onPointerCancel={stopDrawing}
      />
    </div>
  )
}

export default SignaturePad
