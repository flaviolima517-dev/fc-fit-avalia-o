import React, { useReducer, useContext, createContext, useEffect, useState } from 'react'
// Recharts used in StudentSummary
import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

// ---------- Utility helpers ----------
const uid = () => Math.random().toString(36).slice(2, 9)

// Basic local DB shape and helpers
const STORAGE_KEY = 'fcfit_avaliacao_db_v1'
const initialDB = {
  version: '1.0.3',
  users: [
    { id: 'admin-1', profile: 'Administrador', username: 'admin', password: 'admin123', name: 'Admin FC Fit' }
  ],
  alunos: [],
  professores: [],
  anamnese: [],
  avaliacoes: [],
  eventos: []
}

function loadDB() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialDB))
      return initialDB
    }
    return JSON.parse(raw)
  } catch (e) {
    console.error('Failed to load DB', e)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initialDB))
    return initialDB
  }
}

function saveDB(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

// ---------- App State (ViewModel) ----------
const AppContext = createContext(null)

const ACTIONS = {
  LOGIN: 'login',
  LOGOUT: 'logout',
  SET_PROFILE: 'set_profile',
  UPDATE_TEMP: 'update_temp',
  SAVE_ANAMNESE: 'save_anamnese',
  SAVE_AVALIACAO: 'save_avaliacao',
  LOAD_DB: 'load_db'
}

function appReducer(state, action) {
  switch (action.type) {
    case ACTIONS.LOAD_DB:
      return { ...state, db: action.payload }
    case ACTIONS.LOGIN:
      return { ...state, user: action.payload, authError: null }
    case ACTIONS.LOGOUT:
      return { ...state, user: null }
    case ACTIONS.SET_PROFILE:
      return { ...state, selectedProfile: action.payload }
    case ACTIONS.UPDATE_TEMP:
      return { ...state, temp: { ...state.temp, ...action.payload } }
    case ACTIONS.SAVE_ANAMNESE: {
      const db = { ...state.db }
      db.anamnese.push(action.payload)
      saveDB(db)
      return { ...state, db, temp: {} }
    }
    case ACTIONS.SAVE_AVALIACAO: {
      const db = { ...state.db }
      db.avaliacoes.push(action.payload)
      saveDB(db)
      return { ...state, db, temp: {} }
    }
    default:
      return state
  }
}

function AppProvider({ children }) {
  const [dbState, setDbState] = useState(loadDB())
  const [state, dispatch] = useReducer(appReducer, {
    db: dbState,
    user: null,
    selectedProfile: null,
    temp: {},
    authError: null
  })

  useEffect(() => setDbState(loadDB()), [])

  useEffect(() => {
    saveDB(state.db)
  }, [state.db])

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  )
}

function useApp() {
  return useContext(AppContext)
}

function LogoHeader() {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="w-24 h-24 rounded-full bg-gradient-to-br from-indigo-500 to-pink-500 flex items-center justify-center text-white text-2xl font-bold">FC</div>
      <div className="text-xl font-semibold">FC Fit+AVALIAÇÃO</div>
      <div className="text-sm text-neutral-400">Seu progresso, sua saúde, sua evolução</div>
    </div>
  )
}

// ---------- 1. Login Screen ----------
function LoginScreen() {
  const { state, dispatch } = useApp()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [recoveryEmail, setRecoveryEmail] = useState('')
  const [recoveryMessage, setRecoveryMessage] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [blockedUntil, setBlockedUntil] = useState(null)

  useEffect(() => {
    if (blockedUntil && new Date() > new Date(blockedUntil)) {
      setAttempts(0)
      setBlockedUntil(null)
    }
  }, [blockedUntil])

  const handleLogin = () => {
    if (!state.selectedProfile) {
      alert('Perfil não selecionado')
      return
    }
    if (blockedUntil) {
      alert('Você excedeu o número de tentativas. Tente novamente mais tarde.')
      return
    }
    setLoading(true)
    setTimeout(() => {
      const db = loadDB()
      const user = db.users.find(u => u.username === username)
      if (!user || user.password !== password) {
        const newAttempts = attempts + 1
        setAttempts(newAttempts)
        if (newAttempts >= 5) {
          const until = new Date(new Date().getTime() + 5 * 60000)
          setBlockedUntil(until)
          alert('Você excedeu o número de tentativas. Tente novamente em 5 minutos.')
        } else alert('Usuário ou senha incorretos')
        setLoading(false)
        return
      }
      dispatch({ type: ACTIONS.LOGIN, payload: user })
      setLoading(false)
    }, 800)
  }

  const sendRecovery = () => {
    const db = loadDB()
    const found = db.users.find(u => u.username === recoveryEmail || u.email === recoveryEmail)
    if (!found) {
      setRecoveryMessage('E-mail não encontrado')
      return
    }
    setRecoveryMessage('Verifique seu e-mail para redefinir sua senha')
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-2xl bg-slate-800 text-slate-100 rounded-2xl shadow-lg p-6 grid grid-cols-2 gap-6">
        <div className="col-span-2 md:col-span-1 flex flex-col gap-6">
          <LogoHeader />

          <div>
            <label className="block text-sm font-medium mb-1">Seleção de Perfil</label>
            <div className="flex gap-2">
              {['Administrador', 'Professor', 'Aluno'].map(p => (
                <button key={p} onClick={() => dispatch({ type: ACTIONS.SET_PROFILE, payload: p })}
                  className={`px-3 py-2 rounded-md border ${state.selectedProfile === p ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-200'}`}>
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium">Usuário (CPF / matrícula / username)</label>
            <input value={username} onChange={e => setUsername(e.target.value)} className="w-full mt-1 p-2 bg-slate-700 border-slate-600 rounded text-slate-100" />
          </div>
          <div>
            <label className="block text-sm font-medium">Senha</label>
            <div className="flex items-center gap-2">
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} className="w-full mt-1 p-2 bg-slate-700 border-slate-600 rounded text-slate-100" />
              <button onClick={() => setShowPassword(v => !v)} className="px-3 py-2 border rounded">{showPassword ? 'Ocultar' : 'Mostrar'}</button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={handleLogin} className="mt-2 px-6 py-3 rounded-lg bg-indigo-600 text-white font-semibold">
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
            <a href="#recovery" className="text-sm text-indigo-300">Esqueci minha senha</a>
          </div>

          <div className="text-xs text-neutral-400 mt-4">Não compartilhe sua senha com ninguém</div>

        </div>

        <div className="col-span-2 md:col-span-1 p-4 border-l border-slate-700">
          <h3 className="text-lg font-semibold mb-2">Recuperação de Acesso</h3>
          <label className="block text-sm">E-mail cadastrado</label>
          <input value={recoveryEmail} onChange={e => setRecoveryEmail(e.target.value)} className="w-full p-2 bg-slate-700 border-slate-600 rounded mt-1 text-slate-100" />
          <button onClick={sendRecovery} className="mt-3 px-4 py-2 rounded bg-indigo-600 text-white">Enviar código de recuperação</button>
          {recoveryMessage && <div className="mt-3 text-sm text-green-400">{recoveryMessage}</div>}

          <div className="mt-6 text-sm text-neutral-400">
            <div>Versão: v1.0.3</div>
            <div><a href="#support" className="text-indigo-300">Suporte técnico</a> • <a className="text-indigo-300" href="#privacy">Política de privacidade</a></div>
          </div>
        </div>

      </div>
    </div>
  )
}

// ---------- 2. Assessment / Anamnese Flow ----------
function AssessmentSelection({ onSelect }) {
  const types = ['Anamnese Inicial', 'Avaliação Física', 'Reavaliação']
  return (
    <div className="p-4">
      <h2 className="text-xl font-semibold mb-3">Seleção de Avaliação</h2>
      <div className="flex gap-3">
        {types.map(t => (
          <button key={t} onClick={() => onSelect(t)} className="px-4 py-3 bg-slate-700 text-slate-100 rounded shadow">{t}</button>
        ))}
      </div>
    </div>
  )
}

function InputRow({ label, value, onChange, type = 'text', placeholder = '' }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="p-2 bg-slate-700 border-slate-600 rounded text-slate-100" />
    </div>
  )
}

function BilateralField({ label, valueR, valueL, onChangeR, onChangeL, unit = 'cm' }) {
  return (
    <div className="grid grid-cols-3 gap-3 items-center p-2 bg-slate-800 border border-slate-700 rounded">
      <div className="font-medium">{label}</div>
      <div>
        <label className="text-xs">Direito</label>
        <input value={valueR} onChange={e => onChangeR(e.target.value)} className="w-full p-1 bg-slate-700 border-slate-600 rounded text-slate-100" />
      </div>
      <div>
        <label className="text-xs">Esquerdo</label>
        <input value={valueL} onChange={e => onChangeL(e.target.value)} className="w-full p-1 bg-slate-700 border-slate-600 rounded text-slate-100" />
      </div>
    </div>
  )
}

function MeasuresForm({ onSave }) {
  const { state, dispatch } = useApp()
  const [form, setForm] = useState(() => state.temp.measures || {
    neck: '',
    shoulderR: '', shoulderL: '',
    armRelaxR: '', armRelaxL: '', armFlexR: '', armFlexL: '', forearmR: '', forearmL: '', wristR: '', wristL: '',
    chest: '', waist: '', abdomen: '', hip: '',
    thighProxR: '', thighProxL: '', thighMidR: '', thighMidL: '', thighDistR: '', thighDistL: '',
    calfR: '', calfL: '', ankleR: '', ankleL: ''
  })

  useEffect(() => dispatch({ type: ACTIONS.UPDATE_TEMP, payload: { measures: form } }), [form])

  const validate = () => {
    for (const k in form) {
      if (form[k] && isNaN(Number(form[k]))) return false
    }
    return true
  }

  const handleSave = () => {
    if (!validate()) { alert('Verifique os campos. Valores numéricos esperados.'); return }
    dispatch({ type: ACTIONS.UPDATE_TEMP, payload: { measures: form } })
    alert('Medidas salvas temporariamente')
    if (onSave) onSave(form)
  }

  return (
    <div className="p-4 space-y-4">
      <h3 className="text-lg font-semibold">Medidas Corporais (bilateral)</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <InputRow label="Pescoço" value={form.neck} onChange={v => setForm(s => ({ ...s, neck: v }))} />
          <div className="mt-3 space-y-2">
            <BilateralField label="Ombro" valueR={form.shoulderR} valueL={form.shoulderL} onChangeR={v => setForm(s => ({ ...s, shoulderR: v }))} onChangeL={v => setForm(s => ({ ...s, shoulderL: v }))} />
            <BilateralField label="Braço Relaxado" valueR={form.armRelaxR} valueL={form.armRelaxL} onChangeR={v => setForm(s => ({ ...s, armRelaxR: v }))} onChangeL={v => setForm(s => ({ ...s, armRelaxL: v }))} />
            <BilateralField label="Braço Contraído" valueR={form.armFlexR} valueL={form.armFlexL} onChangeR={v => setForm(s => ({ ...s, armFlexR: v }))} onChangeL={v => setForm(s => ({ ...s, armFlexL: v }))} />
            <BilateralField label="Antebraço" valueR={form.forearmR} valueL={form.forearmL} onChangeR={v => setForm(s => ({ ...s, forearmR: v }))} onChangeL={v => setForm(s => ({ ...s, forearmL: v }))} />
            <div className="mt-2"><InputRow label="Punho (Direito)" value={form.wristR} onChange={v => setForm(s => ({ ...s, wristR: v }))} /><InputRow label="Punho (Esquerdo)" value={form.wristL} onChange={v => setForm(s => ({ ...s, wristL: v }))} /></div>
          </div>
        </div>

        <div>
          <h4 className="font-medium">Tronco</h4>
          <InputRow label="Tórax" value={form.chest} onChange={v => setForm(s => ({ ...s, chest: v }))} />
          <InputRow label="Cintura" value={form.waist} onChange={v => setForm(s => ({ ...s, waist: v }))} />
          <InputRow label="Abdômen" value={form.abdomen} onChange={v => setForm(s => ({ ...s, abdomen: v }))} />
          <InputRow label="Quadril" value={form.hip} onChange={v => setForm(s => ({ ...s, hip: v }))} />

          <div className="mt-3 space-y-2">
            <BilateralField label="Coxa Proximal" valueR={form.thighProxR} valueL={form.thighProxL} onChangeR={v => setForm(s => ({ ...s, thighProxR: v }))} onChangeL={v => setForm(s => ({ ...s, thighProxL: v }))} />
            <BilateralField label="Coxa Média" valueR={form.thighMidR} valueL={form.thighMidL} onChangeR={v => setForm(s => ({ ...s, thighMidR: v }))} onChangeL={v => setForm(s => ({ ...s, thighMidL: v }))} />
            <BilateralField label="Coxa Distal" valueR={form.thighDistR} valueL={form.thighDistL} onChangeR={v => setForm(s => ({ ...s, thighDistR: v }))} onChangeL={v => setForm(s => ({ ...s, thighDistL: v }))} />
            <BilateralField label="Panturrilha" valueR={form.calfR} valueL={form.calfL} onChangeR={v => setForm(s => ({ ...s, calfR: v }))} onChangeL={v => setForm(s => ({ ...s, calfL: v }))} />
            <div className="mt-2"><InputRow label="Tornozelo (Direito)" value={form.ankleR} onChange={v => setForm(s => ({ ...s, ankleR: v }))} /><InputRow label="Tornozelo (Esquerdo)" value={form.ankleL} onChange={v => setForm(s => ({ ...s, ankleL: v }))} /></div>
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={handleSave} className="px-4 py-2 bg-indigo-600 text-white rounded">Salvar (temporário)</button>
        <button onClick={() => {
          const payload = {
            id: uid(),
            date: new Date().toISOString(),
            type: 'medidas',
            measures: form,
            author: state.user ? state.user.id : 'anon'
          }
          dispatch({ type: ACTIONS.SAVE_AVALIACAO, payload })
          alert('Avaliação salva')
        }} className="px-4 py-2 border rounded">Salvar e Registrar</button>
      </div>

    </div>
  )
}

function DobrasForm() {
  const { state, dispatch } = useApp()
  const [dobras, setDobras] = useState(() => state.temp.dobras || {
    peitoral: '', axilar: '', triceps: '', subescapular: '', suprailiaca: '', abdomen: '', coxa: ''
  })

  useEffect(() => dispatch({ type: ACTIONS.UPDATE_TEMP, payload: { dobras } }), [dobras])

  const sum = Object.values(dobras).reduce((acc, v) => acc + (v ? Number(v) : 0), 0)

  const save = () => {
    for (const k in dobras) if (dobras[k] && isNaN(Number(dobras[k]))) { alert('Valores numéricos esperados'); return }
    const soma = sum
    const percentual = Math.max(3, Math.min(60, 0.5 * soma))
    const payload = { id: uid(), date: new Date().toISOString(), type: 'dobras', dobras, soma, percentual, author: state.user ? state.user.id : 'anon' }
    dispatch({ type: ACTIONS.SAVE_ANAMNESE, payload })
    alert('Dobras salvas')
  }

  return (
    <div className="p-4">
      <h3 className="text-lg font-semibold">Dobras Cutâneas (medir preferencialmente lado direito)</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Object.keys(dobras).map(k => (
          <div key={k}>
            <label className="text-sm font-medium capitalize">{k}</label>
            <input value={dobras[k]} onChange={e => setDobras(s => ({ ...s, [k]: e.target.value }))} className="w-full p-2 bg-slate-700 border-slate-600 rounded mt-1 text-slate-100" />
          </div>
        ))}
      </div>
      <div className="mt-3">Soma: {sum} mm — Est. % gordura: {Math.round(Math.max(3, Math.min(60, 0.5 * sum))) }%</div>
      <div className="mt-3 flex gap-2"><button onClick={save} className="px-3 py-2 rounded bg-indigo-600 text-white">Salvar Dobras</button></div>
    </div>
  )
}

// ---------- 3. Simple Chat ----------
function SimpleChat() {
  const [messages, setMessages] = useState([{ id: uid(), from: 'assistant', text: 'Olá! Em que posso ajudar na avaliação?' }])
  const [text, setText] = useState('')

  const send = () => {
    if (!text.trim()) return
    const userMsg = { id: uid(), from: 'user', text }
    setMessages(m => [...m, userMsg])
    setText('')
    setTimeout(() => {
      const reply = { id: uid(), from: 'assistant', text: cannedReply(text) }
      setMessages(m => [...m, reply])
    }, 600)
  }

  return (
    <div className="p-3 border rounded h-64 flex flex-col bg-slate-800">
      <div className="flex-1 overflow-auto space-y-2 mb-2">
        {messages.map(m => (
          <div key={m.id} className={`p-2 rounded ${m.from === 'assistant' ? 'bg-slate-700 self-start text-slate-100' : 'bg-indigo-600 text-white self-end'}`}>{m.text}</div>
        ))}
      </div>
      <div className="flex gap-2">
        <input value={text} onChange={e => setText(e.target.value)} className="flex-1 p-2 bg-slate-700 border-slate-600 rounded text-slate-100" />
        <button onClick={send} className="px-3 py-2 bg-indigo-600 text-white rounded">Enviar</button>
      </div>
    </div>
  )
}

function cannedReply(userText) {
  const t = userText.toLowerCase()
  if (t.includes('reavalia')) return 'Para reavaliação, selecione "Reavaliação" na tela de seleção e escolha a avaliação anterior para comparar medidas.'
  if (t.includes('dobras')) return 'As dobras devem ser feitas no lado direito. Use o protocolo Jackson & Pollock conforme o sexo do aluno.'
  if (t.includes('imc')) return 'IMC = peso (kg) ÷ altura(m)^2. Interpretação deve considerar composição corporal.'
  return 'Posso ajudar com medidas, salvar avaliações ou gerar relatórios. Deseja que eu gere um resumo da avaliação atual?'
}

// ---------- 4. Summary / Dashboard / Charts ----------
function StudentSummary({ alunoId }) {
  const { state } = useApp()
  const avals = state.db.avaliacoes.slice().reverse().slice(0, 10)
  const dataset = avals.map(a => ({ date: new Date(a.date).toLocaleDateString(), weight: a.measures && a.measures.weight ? Number(a.measures.weight) : null }))

  return (
    <div className="p-4">
      <h3 className="text-lg font-semibold">Resumo do Aluno</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
        <div className="p-3 bg-slate-800 border border-slate-700 rounded">
          <div className="font-medium">Últimas Avaliações</div>
          <div className="mt-2 space-y-2 max-h-48 overflow-auto">
            {avals.map(a => (<div key={a.id} className="p-2 border rounded bg-slate-700 text-slate-100">{a.type} • {new Date(a.date).toLocaleString()}</div>))}
          </div>
        </div>

        <div className="p-3 bg-slate-800 border border-slate-700 rounded">
          <div className="font-medium">Gráfico (Peso)</div>
          <div style={{ height: 200 }} className="mt-2">
            <ResponsiveContainer>
              <LineChart data={dataset}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="weight" stroke="#8884d8" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-4 p-3 bg-slate-800 border border-slate-700 rounded">
        <div className="font-medium">Comparativo Antes / Depois</div>
        <div className="text-sm mt-2">Selecione duas avaliações para comparar — funcionalidade preparada para implementação.</div>
      </div>
    </div>
  )
}

// ---------- Main App Layout & Routing (simple internal routing) ----------
function TopNav({ onLogout }) {
  const { state } = useApp()
  return (
    <div className="w-full flex items-center justify-between p-3 border-b bg-slate-900 text-slate-100">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded bg-indigo-600 text-white flex items-center justify-center">FC</div>
        <div>
          <div className="font-semibold">FC Fit+AVALIAÇÃO</div>
          <div className="text-xs text-neutral-400">Versão: {state.db.version}</div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="text-sm">{state.user ? state.user.name : 'Convidado'}</div>
        {state.user ? <button onClick={onLogout} className="px-3 py-1 border rounded">Sair</button> : null}
      </div>
    </div>
  )
}

function AppShell() {
  const { state, dispatch } = useApp()
  const [route, setRoute] = useState('home')
  const [selectedType, setSelectedType] = useState(null)

  useEffect(() => {
    if (!state.user) setRoute('login')
    else setRoute('home')
  }, [state.user])

  const logout = () => dispatch({ type: ACTIONS.LOGOUT })

  if (route === 'login') return <LoginScreen />

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <TopNav onLogout={logout} />
      <div className="p-4 grid grid-cols-4 gap-4">
        <div className="col-span-1">
          <div className="p-3 bg-slate-800 rounded shadow">
            <h4 className="font-semibold mb-2">Menu</h4>
            <nav className="flex flex-col gap-2">
              <button onClick={() => setRoute('home')} className={`text-left p-2 rounded ${route==='home' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-100'}`}>Dashboard</button>
              <button onClick={() => setRoute('select')} className={`text-left p-2 rounded ${route==='select' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-100'}`}>Nova Avaliação</button>
              <button onClick={() => setRoute('measures')} className={`text-left p-2 rounded ${route==='measures' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-100'}`}>Medidas</button>
              <button onClick={() => setRoute('dobras')} className={`text-left p-2 rounded ${route==='dobras' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-100'}`}>Dobras Cutâneas</button>
              <button onClick={() => setRoute('chat')} className={`text-left p-2 rounded ${route==='chat' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-100'}`}>Chat</button>
              <button onClick={() => setRoute('students')} className={`text-left p-2 rounded ${route==='students' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-100'}`}>Alunos</button>
            </nav>
          </div>

          <div className="mt-4 p-3 bg-slate-800 rounded shadow">
            <div className="text-sm font-medium">Notificações</div>
            <div className="text-xs text-neutral-400 mt-2">Lembretes locais ativados (placeholder)</div>
          </div>
        </div>

        <div className="col-span-3">
          <div className="bg-slate-800 rounded shadow p-3 min-h-[60vh]">
            {route === 'home' && <StudentSummary />}
            {route === 'select' && <AssessmentSelection onSelect={t => { setSelectedType(t); setRoute('form') }} />}
            {route === 'form' && selectedType && <div><h2 className="font-semibold mb-2">{selectedType}</h2><MeasuresForm /></div>}
            {route === 'measures' && <MeasuresForm />}
            {route === 'dobras' && <DobrasForm />}
            {route === 'chat' && <SimpleChat />}
            {route === 'students' && <div className="p-3">Lista de alunos (em desenvolvimento) — cadastrar e gerenciar perfis.</div>}
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------- Root App ----------
export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  )
}