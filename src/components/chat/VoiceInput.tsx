'use client'

import { useState, useRef, useCallback } from 'react'

interface Props {
  onTranscript: (text: string) => void
}

// Browser Speech Recognition types
interface ISpeechRecognition extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  onresult: ((event: ISpeechRecognitionEvent) => void) | null
}

interface ISpeechRecognitionEvent {
  results: { 0: { transcript: string } }[]
}

declare global {
  interface Window {
    webkitSpeechRecognition?: new () => ISpeechRecognition
    SpeechRecognition?: new () => ISpeechRecognition
  }
}

export default function VoiceInput({ onTranscript }: Props) {
  const [isRecording, setIsRecording] = useState(false)
  const [error, setError] = useState('')
  const recognitionRef = useRef<ISpeechRecognition | null>(null)

  const startRecording = useCallback(() => {
    const SpeechRecognitionAPI = window.webkitSpeechRecognition || window.SpeechRecognition
    if (!SpeechRecognitionAPI) {
      setError('Tarayıcın sesli girişi desteklemiyor.')
      setTimeout(() => setError(''), 3000)
      return
    }

    const recognition = new SpeechRecognitionAPI()
    recognition.lang = 'tr-TR'
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onstart = () => setIsRecording(true)
    recognition.onend = () => setIsRecording(false)
    recognition.onerror = () => {
      setIsRecording(false)
      setError('Ses tanıma hatası.')
      setTimeout(() => setError(''), 3000)
    }
    recognition.onresult = (event: ISpeechRecognitionEvent) => {
      const transcript = event.results[0][0].transcript
      onTranscript(transcript)
    }

    recognitionRef.current = recognition
    recognition.start()
  }, [onTranscript])

  function stopRecording() {
    recognitionRef.current?.stop()
    setIsRecording(false)
  }

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={isRecording ? stopRecording : startRecording}
        title={isRecording ? 'Kaydı durdur' : 'Sesle giriş yap'}
        style={{
          background: isRecording ? 'rgba(224,85,85,0.2)' : 'transparent',
          border: isRecording ? '1px solid rgba(224,85,85,0.4)' : '1px solid transparent',
          borderRadius: '8px',
          padding: '0.5rem',
          cursor: 'pointer',
          color: isRecording ? '#e05555' : '#555568',
          fontSize: '1rem',
          transition: 'all 0.2s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '36px',
          height: '36px'
        }}
        onMouseEnter={e => { if (!isRecording) (e.currentTarget as HTMLButtonElement).style.color = '#888899' }}
        onMouseLeave={e => { if (!isRecording) (e.currentTarget as HTMLButtonElement).style.color = '#555568' }}
      >
        {isRecording ? '⏹' : '🎤'}
      </button>
      {error && (
        <div style={{
          position: 'absolute',
          bottom: '110%',
          right: '0',
          background: '#1a1a1a',
          border: '1px solid #e05555',
          borderRadius: '6px',
          padding: '0.375rem 0.625rem',
          fontSize: '0.75rem',
          color: '#e05555',
          whiteSpace: 'nowrap',
          fontFamily: 'sans-serif'
        }}>
          {error}
        </div>
      )}
    </div>
  )
}
