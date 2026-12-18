import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Card, CardContent, Grid, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, TextField, InputAdornment,
  Chip, IconButton, Select, MenuItem, Dialog, DialogTitle, DialogContent,
  DialogContentText, DialogActions, Button, Snackbar, Alert, CircularProgress,
  Divider, Tooltip,
  FormControlLabel, Switch,
} from '@mui/material';
import { Search, Users, Shield, FileText, Building2, Trash2, FlaskConical, Play, CalendarPlus, MessageCircle, Save, SlidersHorizontal } from 'lucide-react';
import { api } from '../api';

interface AdminStats {
  totalUsuarios: number;
  activos: number;
  inactivos: number;
  porPlan: Record<string, number>;
  totalPolizas: number;
  totalClientes: number;
  totalEmpresas: number;
  misPolizas: number;
  misClientes: number;
  misEmpresas: number;
}

interface AdminUser {
  id: string;
  email: string;
  nombre: string;
  telefono: string | null;
  plan: string;
  estado: string;
  isAdmin: boolean;
  isTestUser: boolean;
  planVencimiento: string | null;
  trialFin: string | null;
  lastLogin: string | null;
  createdAt: string;
  _count: { polizas: number; clientes: number; empresas: number };
}

interface WeeklySummaryAudit {
  weekStart: string;
  totalPas: number;
  pasWithValidPhone: number;
  policiesExpiring: number;
  pasWithoutExpirations: number;
  dispatches: number;
  byStatus: Record<string, number>;
  recent: Array<{
    id: string;
    pasName: string;
    pasEmail: string;
    recipient: string;
    weekStart: string;
    policyCount: number;
    totalChunks: number;
    status: string;
    attemptCount: number;
    sentAt: string | null;
    errorMessage: string | null;
  }>;
}

interface AdminPlan {
  key: string;
  name: string;
  monthlyPrice: number | string;
  annualPrice: number;
  annualEnabled: boolean;
  annualDiscountMonths: number;
  isVisible: boolean;
  features: string[];
}

const planColors: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'info'> = {
  TRIAL: 'default',
  EMPRENDEDOR: 'info',
  PROFESIONAL: 'success',
  AGENCIA: 'warning',
};

const estadoColors: Record<string, 'success' | 'error'> = {
  ACTIVO: 'success',
  INACTIVO: 'error',
};

export const AdminPage = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [weeklyAudit, setWeeklyAudit] = useState<WeeklySummaryAudit | null>(null);
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [savingPlan, setSavingPlan] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [phoneDrafts, setPhoneDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [deleteDialog, setDeleteDialog] = useState<AdminUser | null>(null);
  const [trialDialog, setTrialDialog] = useState<AdminUser | null>(null);
  const [trialDays, setTrialDays] = useState(30);
  const [trialMode, setTrialMode] = useState<'extend' | 'set'>('extend');
  const [trialLoading, setTrialLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' });

  // Testing Lab state
  const [selectedUserId, setSelectedUserId] = useState('');
  const [jobLoading, setJobLoading] = useState(false);
  const [seedLoading, setSeedLoading] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [statsData, usersData, weeklyData, plansData] = await Promise.all([
        api.admin.stats(),
        api.admin.users(search || undefined),
        api.admin.weeklySummaries(),
        api.admin.plans(),
      ]);
      setStats(statsData);
      setUsers(usersData);
      setWeeklyAudit(weeklyData);
      setPlans(plansData);
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSavePhone = async (userId: string, current: string | null) => {
    const telefono = (phoneDrafts[userId] ?? current ?? '').trim();
    try {
      await api.admin.updateUser(userId, { telefono });
      setSnackbar({ open: true, message: 'Teléfono del PAS actualizado', severity: 'success' });
      loadData();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    }
  };

  const handleChangePlan = async (userId: string, plan: string) => {
    try {
      await api.admin.updateUser(userId, { plan });
      setSnackbar({ open: true, message: 'Plan actualizado', severity: 'success' });
      loadData();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    }
  };

  const updatePlanDraft = (key: string, changes: Partial<AdminPlan>) => {
    setPlans((current) => current.map((plan) => plan.key === key ? { ...plan, ...changes } : plan));
  };

  const handleSavePlan = async (plan: AdminPlan) => {
    setSavingPlan(plan.key);
    try {
      const updated = await api.admin.updatePlan(plan.key, {
        name: plan.name,
        monthlyPrice: Number(String(plan.monthlyPrice).replace(',', '.')),
        isVisible: plan.isVisible,
        annualEnabled: plan.annualEnabled,
        features: plan.features,
      });
      updatePlanDraft(plan.key, updated);
      setSnackbar({ open: true, message: `${updated.name} actualizado`, severity: 'success' });
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSavingPlan(null);
    }
  };

  const handleToggleEstado = async (user: AdminUser) => {
    try {
      const nuevoEstado = user.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
      await api.admin.updateUser(user.id, { estado: nuevoEstado });
      setSnackbar({ open: true, message: `Usuario ${nuevoEstado === 'ACTIVO' ? 'activado' : 'desactivado'}`, severity: 'success' });
      loadData();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!deleteDialog) return;
    try {
      await api.admin.deleteUser(deleteDialog.id);
      setSnackbar({ open: true, message: 'Usuario eliminado', severity: 'success' });
      setDeleteDialog(null);
      loadData();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    }
  };

  const handleToggleTestUser = async (user: AdminUser) => {
    try {
      await api.admin.updateUser(user.id, { isTestUser: !user.isTestUser });
      setSnackbar({ open: true, message: user.isTestUser ? 'Quitado de usuarios de prueba' : 'Marcado como usuario de prueba', severity: 'success' });
      loadData();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    }
  };

  const handleOpenTrialDialog = (user: AdminUser) => {
    setTrialDialog(user);
    setTrialDays(30);
    setTrialMode('extend');
  };

  const handleUpdateTrial = async () => {
    if (!trialDialog) return;
    if (!Number.isInteger(trialDays) || trialDays < 1 || trialDays > 365) {
      setSnackbar({ open: true, message: 'Ingresá entre 1 y 365 días', severity: 'error' });
      return;
    }

    setTrialLoading(true);
    try {
      await api.admin.updateUser(trialDialog.id, { trialDays, trialMode });
      setSnackbar({ open: true, message: 'Período de prueba actualizado', severity: 'success' });
      setTrialDialog(null);
      loadData();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    } finally {
      setTrialLoading(false);
    }
  };

  const formatDate = (d: string | null) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const getDaysRemaining = (d: string | null) => {
    if (!d) return null;
    return Math.ceil((new Date(d).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  };

  const handleRunJobs = async () => {
    setJobLoading(true);
    try {
      const res = await api.admin.runJobs();
      setSnackbar({ open: true, message: `Jobs ejecutados: ${JSON.stringify(res.results)}`, severity: 'success' });
      loadData();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    } finally {
      setJobLoading(false);
    }
  };

  const handleTestSeed = async (scenario: string) => {
    if (!selectedUserId) {
      setSnackbar({ open: true, message: 'Seleccioná un usuario primero', severity: 'error' });
      return;
    }
    setSeedLoading(scenario);
    try {
      const res = await api.admin.testSeed(selectedUserId, scenario);
      setSnackbar({ open: true, message: res.message || 'Escenario aplicado', severity: 'success' });
      loadData();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSeedLoading('');
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 800, mb: 3 }}>
        <Shield size={28} style={{ verticalAlign: 'middle', marginRight: 8 }} />
        Panel de Administración
      </Typography>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {[
          { label: 'Usuarios registrados · plataforma', value: stats?.totalUsuarios ?? 0, icon: <Users size={28} />, color: '#1a237e' },
          { label: 'Usuarios activos · plataforma', value: stats?.activos ?? 0, icon: <Users size={28} />, color: '#2e7d32' },
          { label: 'Mis pólizas', value: stats?.misPolizas ?? 0, icon: <FileText size={28} />, color: '#f57c00' },
          { label: 'Mis clientes', value: stats?.misClientes ?? 0, icon: <Users size={28} />, color: '#2479a6' },
          { label: 'Mis empresas', value: stats?.misEmpresas ?? 0, icon: <Building2 size={28} />, color: '#7b1fa2' },
          { label: 'Pólizas · plataforma', value: stats?.totalPolizas ?? 0, icon: <FileText size={28} />, color: '#b96b00' },
        ].map((card) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={card.label}>
            <Card sx={{ borderRadius: 3, boxShadow: '0 2px 12px rgba(0,0,0,0.08)' }}>
              <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{
                  width: 52, height: 52, borderRadius: 3, display: 'flex',
                  alignItems: 'center', justifyContent: 'center',
                  bgcolor: `${card.color}15`, color: card.color,
                }}>
                  {card.icon}
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">{card.label}</Typography>
                  <Typography variant="h4" sx={{ fontWeight: 800 }}>{card.value}</Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Plan distribution */}
      {stats?.porPlan && (
        <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
          {Object.entries(stats.porPlan).map(([plan, count]) => (
            <Chip
              key={plan}
              label={`${plan}: ${count}`}
              color={planColors[plan] || 'default'}
              variant="outlined"
              sx={{ fontWeight: 600 }}
            />
          ))}
        </Box>
      )}

      <Card sx={{ borderRadius: 3, mb: 4, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ bgcolor: '#0d3b2a', color: 'white', px: 3, py: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <SlidersHorizontal size={24} />
          <Box>
            <Typography variant="h6" fontWeight={900}>Configuración de planes</Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.75)' }}>
              Precio, publicación y beneficios visibles en la pantalla de pagos
            </Typography>
          </Box>
        </Box>
        <CardContent sx={{ bgcolor: '#f6faf7' }}>
          <Alert severity="info" sx={{ mb: 2.5 }}>
            El plan anual cobra 10 meses y brinda 12 meses de acceso. Los cambios aplican a nuevas suscripciones; las existentes conservan su importe.
          </Alert>
          <Grid container spacing={2.5}>
            {plans.map((plan) => (
              <Grid key={plan.key} size={{ xs: 12, lg: 4 }}>
                <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5, height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Chip label={plan.key} size="small" color={plan.isVisible ? 'success' : 'default'} />
                    <FormControlLabel
                      label={plan.isVisible ? 'Publicado' : 'Oculto'}
                      labelPlacement="start"
                      control={<Switch checked={plan.isVisible} onChange={(event) => updatePlanDraft(plan.key, { isVisible: event.target.checked })} />}
                      sx={{ m: 0 }}
                    />
                  </Box>
                  <TextField
                    label="Nombre del plan"
                    value={plan.name}
                    onChange={(event) => updatePlanDraft(plan.key, { name: event.target.value })}
                    fullWidth
                    size="small"
                    sx={{ mb: 2 }}
                  />
                  <TextField
                    label="Precio mensual"
                    value={plan.monthlyPrice}
                    onChange={(event) => updatePlanDraft(plan.key, { monthlyPrice: event.target.value.replace(/[^\d.,]/g, '') })}
                    type="text"
                    fullWidth
                    size="small"
                    inputProps={{ inputMode: 'decimal' }}
                    InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
                    sx={{ mb: 1 }}
                  />
                  <FormControlLabel
                    control={<Switch checked={plan.annualEnabled} onChange={(event) => updatePlanDraft(plan.key, { annualEnabled: event.target.checked })} />}
                    label="Ofrecer opción anual"
                    sx={{ mb: 0.5 }}
                  />
                  {plan.annualEnabled && (
                    <Typography variant="caption" color="success.main" fontWeight={800} sx={{ mb: 2 }}>
                      Total anual: ${new Intl.NumberFormat('es-AR').format(Number(String(plan.monthlyPrice || 0).replace(',', '.')) * 10)} · ahorro de 2 meses
                    </Typography>
                  )}
                  <TextField
                    label="Beneficios (uno por línea)"
                    value={plan.features.join('\n')}
                    onChange={(event) => updatePlanDraft(plan.key, { features: event.target.value.split('\n') })}
                    multiline
                    minRows={5}
                    fullWidth
                    size="small"
                    sx={{ mb: 2, flexGrow: 1 }}
                  />
                  <Button
                    variant="contained"
                    startIcon={savingPlan === plan.key ? <CircularProgress size={16} color="inherit" /> : <Save size={16} />}
                    disabled={savingPlan === plan.key}
                    onClick={() => handleSavePlan(plan)}
                    sx={{ bgcolor: '#0d3b2a', '&:hover': { bgcolor: '#08291d' }, textTransform: 'none', fontWeight: 800 }}
                  >
                    Guardar plan
                  </Button>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      <Card sx={{ borderRadius: 3, mb: 4, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ bgcolor: '#111936', color: 'white', px: 3, py: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <MessageCircle size={24} />
          <Box>
            <Typography variant="h6" fontWeight={900}>Auditoría de resúmenes semanales</Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.7)' }}>
              Envíos de los lunes 08:00 · administradores excluidos
            </Typography>
          </Box>
        </Box>
        <CardContent>
          <Grid container spacing={2} sx={{ mb: 2.5 }}>
            {[
              { label: 'PAS activos', value: weeklyAudit?.totalPas ?? 0, detail: `${weeklyAudit?.pasWithValidPhone ?? 0} con teléfono` },
              { label: 'Pólizas próximos 7 días', value: weeklyAudit?.policiesExpiring ?? 0, detail: 'ventana actual' },
              { label: 'PAS sin vencimientos', value: weeklyAudit?.pasWithoutExpirations ?? 0, detail: 'también reciben aviso' },
              { label: 'Despachos de la semana', value: weeklyAudit?.dispatches ?? 0, detail: Object.entries(weeklyAudit?.byStatus || {}).map(([key, value]) => `${key}: ${value}`).join(' · ') || 'sin ejecutar' },
            ].map((item) => (
              <Grid key={item.label} size={{ xs: 12, sm: 6, md: 3 }}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={800} textTransform="uppercase">{item.label}</Typography>
                  <Typography variant="h4" fontWeight={900} sx={{ my: 0.5 }}>{item.value}</Typography>
                  <Typography variant="caption" color="text.secondary">{item.detail}</Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>

          <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 1 }}>Últimos despachos</Typography>
          <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 300 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  {['PAS', 'Semana', 'Pólizas', 'Partes', 'Estado', 'Intentos', 'Enviado / error'].map((header) => (
                    <TableCell key={header} sx={{ fontWeight: 800 }}>{header}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {(weeklyAudit?.recent || []).map((item) => (
                  <TableRow key={item.id} hover>
                    <TableCell><Typography variant="body2" fontWeight={700}>{item.pasName}</Typography><Typography variant="caption" color="text.secondary">{item.pasEmail}</Typography></TableCell>
                    <TableCell>{formatDate(item.weekStart)}</TableCell>
                    <TableCell>{item.policyCount}</TableCell>
                    <TableCell>{item.totalChunks}</TableCell>
                    <TableCell><Chip size="small" label={item.status} color={item.status === 'FAILED' ? 'error' : item.status === 'READ' || item.status === 'DELIVERED' ? 'success' : 'info'} /></TableCell>
                    <TableCell>{item.attemptCount}</TableCell>
                    <TableCell>{item.errorMessage ? <Typography variant="caption" color="error">{item.errorMessage}</Typography> : item.sentAt ? formatDate(item.sentAt) : '—'}</TableCell>
                  </TableRow>
                ))}
                {!weeklyAudit?.recent?.length && <TableRow><TableCell colSpan={7} align="center" sx={{ py: 3, color: 'text.secondary' }}>Todavía no hay despachos registrados.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {/* Search */}
      <TextField
        fullWidth
        placeholder="Buscar por nombre o email..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start"><Search size={20} /></InputAdornment>
          ),
        }}
        sx={{ mb: 3 }}
      />

      {/* Testing Lab */}
      <Card sx={{ borderRadius: 3, mb: 4, border: '1.5px dashed', borderColor: 'warning.main', bgcolor: 'warning.50' }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <FlaskConical size={20} color="#ed6c02" />
            <Typography variant="h6" sx={{ fontWeight: 700, color: 'warning.dark' }}>
              Laboratorio de Testing
            </Typography>
            <Chip label="Solo admins" size="small" color="warning" sx={{ ml: 1 }} />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Modificá fechas y estados en la DB para simular escenarios sin esperar. Después usá "Ejecutar Jobs" para ver el resultado.
          </Typography>

          <Divider sx={{ mb: 2 }} />

          {/* Run Jobs */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
            <Button
              variant="contained"
              color="success"
              startIcon={jobLoading ? <CircularProgress size={16} color="inherit" /> : <Play size={16} />}
              onClick={handleRunJobs}
              disabled={jobLoading}
            >
              Ejecutar Jobs Ahora
            </Button>
            <Typography variant="caption" color="text.secondary">
              Corre actualización y limpieza de pólizas, recordatorios y resumen semanal para usuarios de prueba.
            </Typography>
          </Box>

          <Divider sx={{ mb: 2 }} />

          {/* User selector + scenarios */}
          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>Simular escenario para usuario:</Typography>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <Select
              size="small"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              displayEmpty
              sx={{ minWidth: 220 }}
            >
              <MenuItem value="" disabled>Seleccionar usuario de prueba...</MenuItem>
              {users.filter(u => u.isTestUser).map((u) => (
                <MenuItem key={u.id} value={u.id}>{u.nombre} ({u.email})</MenuItem>
              ))}
            </Select>
          </Box>

          {[
            { scenario: 'expiring_1d', label: 'Suscripción vence en 1 día', color: 'error' as const },
            { scenario: 'expiring_3d', label: 'Suscripción vence en 3 días', color: 'warning' as const },
            { scenario: 'expired', label: 'Suscripción vencida', color: 'error' as const },
            { scenario: 'day1_referrals', label: 'Simular día 1 (reset referidos)', color: 'info' as const },
            { scenario: 'policy_vencida', label: 'Póliza vencida', color: 'error' as const },
            { scenario: 'policy_vence_pronto', label: 'Póliza vence pronto (3 días)', color: 'warning' as const },
          ].map(({ scenario, label, color }) => (
            <Tooltip key={scenario} title={!selectedUserId ? 'Seleccioná un usuario primero' : ''}>
              <span>
                <Button
                  key={scenario}
                  variant="outlined"
                  color={color}
                  size="small"
                  sx={{ mt: 1, mr: 1 }}
                  disabled={!selectedUserId || seedLoading === scenario}
                  startIcon={seedLoading === scenario ? <CircularProgress size={14} color="inherit" /> : null}
                  onClick={() => handleTestSeed(scenario)}
                >
                  {label}
                </Button>
              </span>
            </Tooltip>
          ))}
        </CardContent>
      </Card>

      {/* Users Table */}
      <TableContainer component={Paper} sx={{ borderRadius: '8px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
        <Table>
          <TableHead>
            <TableRow sx={{ bgcolor: 'primary.main' }}>
              {['Nombre', 'Email', 'Teléfono PAS', 'Plan', 'Prueba', 'Estado', 'Pólizas', 'Clientes', 'Último Login', 'Registro', 'Acciones'].map((h) => (
                <TableCell key={h} sx={{ color: 'white', fontWeight: 700 }}>{h}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((u) => {
              const trialDaysRemaining = getDaysRemaining(u.trialFin);
              const isTrial = u.plan === 'TRIAL';

              return (
                <TableRow key={u.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {u.nombre}
                      {u.isAdmin && <Chip label="Admin" size="small" color="error" sx={{ height: 20, fontSize: '0.7rem' }} />}
                      {u.isTestUser && <Chip label="Test" size="small" color="warning" sx={{ height: 20, fontSize: '0.7rem' }} />}
                    </Box>
                  </TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell><Box sx={{ display: 'flex', alignItems: 'center', minWidth: 190 }}><TextField size="small" aria-label={`Teléfono de ${u.nombre}`} placeholder="+54 9..." value={phoneDrafts[u.id] ?? u.telefono ?? ''} onChange={(e) => setPhoneDrafts((old) => ({ ...old, [u.id]: e.target.value }))} inputProps={{ inputMode: 'tel' }} /><Tooltip title="Guardar teléfono"><span><IconButton size="small" onClick={() => handleSavePhone(u.id, u.telefono)} disabled={(phoneDrafts[u.id] ?? u.telefono ?? '') === (u.telefono ?? '')}><Save size={16} /></IconButton></span></Tooltip></Box></TableCell>
                  <TableCell>
                    <Select
                      size="small"
                      value={u.plan}
                      onChange={(e) => handleChangePlan(u.id, e.target.value)}
                      sx={{ minWidth: 140 }}
                    >
                      <MenuItem value="TRIAL">Trial</MenuItem>
                      <MenuItem value="EMPRENDEDOR">Emprendedor</MenuItem>
                      <MenuItem value="PROFESIONAL">Profesional</MenuItem>
                      <MenuItem value="AGENCIA">Agencia</MenuItem>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {isTrial ? (
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {formatDate(u.trialFin)}
                        </Typography>
                        <Typography variant="caption" color={trialDaysRemaining !== null && trialDaysRemaining <= 0 ? 'error' : 'text.secondary'}>
                          {trialDaysRemaining !== null && trialDaysRemaining > 0 ? `${trialDaysRemaining} días` : 'Vencida'}
                        </Typography>
                      </Box>
                    ) : '—'}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={u.estado}
                      color={estadoColors[u.estado] || 'default'}
                      size="small"
                      onClick={() => handleToggleEstado(u)}
                      sx={{ cursor: 'pointer', fontWeight: 600 }}
                    />
                  </TableCell>
                  <TableCell>{u._count.polizas}</TableCell>
                  <TableCell>{u._count.clientes}</TableCell>
                  <TableCell>{formatDate(u.lastLogin)}</TableCell>
                  <TableCell>{formatDate(u.createdAt)}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <Tooltip title={isTrial ? 'Modificar período de prueba' : 'Disponible solo para usuarios Trial'}>
                        <span>
                          <IconButton
                            size="small"
                            color={isTrial ? 'primary' : 'default'}
                            onClick={() => handleOpenTrialDialog(u)}
                            disabled={!isTrial || u.isAdmin}
                          >
                            <CalendarPlus size={16} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={u.isTestUser ? 'Quitar como usuario de prueba' : 'Marcar como usuario de prueba'}>
                        <IconButton
                          size="small"
                          color={u.isTestUser ? 'warning' : 'default'}
                          onClick={() => handleToggleTestUser(u)}
                          disabled={u.isAdmin}
                        >
                          <FlaskConical size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={u.isAdmin ? 'No se puede eliminar un admin' : 'Eliminar usuario'}>
                        <span>
                          <IconButton
                            color="error"
                            size="small"
                            onClick={() => setDeleteDialog(u)}
                            disabled={u.isAdmin}
                          >
                            <Trash2 size={18} />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}
            {users.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} align="center" sx={{ py: 5, color: 'text.secondary', fontWeight: 600 }}>
                  No hay datos
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteDialog} onClose={() => setDeleteDialog(null)}>
        <DialogTitle>Eliminar Usuario</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Estás seguro de que querés eliminar a <strong>{deleteDialog?.nombre}</strong> ({deleteDialog?.email})?
            Esto eliminará todas sus pólizas, clientes y datos asociados. Esta acción no se puede deshacer.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog(null)}>Cancelar</Button>
          <Button onClick={handleDelete} color="error" variant="contained">Eliminar</Button>
        </DialogActions>
      </Dialog>

      {/* Trial Dialog */}
      <Dialog open={!!trialDialog} onClose={() => !trialLoading && setTrialDialog(null)} fullWidth maxWidth="xs">
        <DialogTitle>Modificar Prueba</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {trialDialog?.nombre} vence actualmente el {formatDate(trialDialog?.trialFin ?? null)}.
          </DialogContentText>
          <TextField
            fullWidth
            label="Días de prueba"
            type="number"
            value={trialDays}
            onChange={(e) => setTrialDays(Number(e.target.value))}
            inputProps={{ min: 1, max: 365, step: 1 }}
            sx={{ mb: 2 }}
          />
          <Select
            fullWidth
            value={trialMode}
            onChange={(e) => setTrialMode(e.target.value as 'extend' | 'set')}
          >
            <MenuItem value="extend">Extender desde vencimiento actual</MenuItem>
            <MenuItem value="set">Recalcular desde hoy</MenuItem>
          </Select>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTrialDialog(null)} disabled={trialLoading}>Cancelar</Button>
          <Button
            onClick={handleUpdateTrial}
            variant="contained"
            disabled={trialLoading}
            startIcon={trialLoading ? <CircularProgress size={16} color="inherit" /> : <CalendarPlus size={16} />}
          >
            Guardar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar(s => ({ ...s, open: false }))}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar(s => ({ ...s, open: false }))}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};
