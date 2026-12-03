import React, { useRef, useEffect } from 'react'

const SignaturePad = ({ onSignatureChange }) => {
  const canvasRef = useRef(null)
  const drawingRef = useRef(false)
  const lastPointRef = useRef(null)
  const lastWidthRef = useRef(4.5)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const resizeCanvas = () => {
      const rect = canvas.parentElement.getBoundingClientRect()
      const ratio = window.devicePixelRatio || 1
      canvas.width = rect.width * ratio
      canvas.height = 200 * ratio
      canvas.style.width = '100%'
      canvas.style.height = '200px'
      const ctx = canvas.getContext('2d')
      ctx.scale(ratio, ratio)
      ctx.strokeStyle = '#111111'
      ctx.lineWidth = 4.5
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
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
    lastPointRef.current = null
    onSignatureChange('')
  }

  return (
    <div className="form-group" style={{ position: 'relative' }}>
      <label style={{ color: '#047857', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
        <span style={{ fontWeight: '700' }}>
          [전자서명] 아래 영역에 손가락/터치로 서명을 직접 그려주세요.
        </span>
        <button type="button" className="btn-clear" onClick={clearCanvas} style={{ fontSize: '0.8rem', padding: '2px 8px', borderRadius: '4px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc' }}>
          지우기 <i className="ph-bold ph-eraser"></i>
        </button>
      </label>

      <canvas
        ref={canvasRef}
        className="signature-pad"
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
