import { useState, useEffect } from 'react'
import type { ClienteWebRecord } from '../../types/api'
import {
  borrarSesionPortalCliente,
  guardarSesionPortalCliente,
  leerSesionPortalCliente
} from '../utils/portalClienteSesion'

export function useClienteAuth() {
  const [cliente, setCliente] = useState<ClienteWebRecord | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const sesion = leerSesionPortalCliente()
    if (sesion) {
      setCliente(sesion.cliente)
      setToken(sesion.token)
    }
    setLoading(false)
  }, [])

  const login = (clienteData: ClienteWebRecord, tokenNuevo: string) => {
    guardarSesionPortalCliente({ cliente: clienteData, token: tokenNuevo })
    setCliente(clienteData)
    setToken(tokenNuevo)
  }

  const logout = () => {
    borrarSesionPortalCliente()
    setCliente(null)
    setToken(null)
  }

  return {
    cliente,
    token,
    loading,
    login,
    logout,
    isAuthenticated: !!cliente
  }
}
