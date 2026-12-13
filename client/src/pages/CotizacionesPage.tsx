import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Card, CardContent, Button, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Paper,
  TextField, InputAdornment, Dialog, DialogTitle, DialogContent,
  DialogActions, Chip, CircularProgress, Select, MenuItem,
  FormControl, InputLabel, Divider, Alert, Snackbar,
  ToggleButtonGroup, ToggleButton
} from '@mui/material';
import Grid from '@mui/material/GridLegacy';
import {
  Plus, Search, Download, Car, Home, Package,
  Link2, QrCode, Copy, Check, FileDown, UserPlus
} from 'lucide-react';
import TwoWheelerIcon from '@mui/icons-material/TwoWheeler';
import { api } from '../api';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DEBUG, debugData } from '../data/debugData';
import { ListingActions } from '../components/ListingActions';
import { printTableReport } from '../utils/reportExports';

// ─── Types ────────────────────────────────────────────────────────────────────
type CotizacionTipo = 'AUTO' | 'MOTO' | 'HOGAR' | 'OTROS';
type CotizacionOrigen = 'MANUAL' | 'LINK_PUBLICO';

interface Cotizacion {
  id: string;
  tipo: CotizacionTipo;
  origen: CotizacionOrigen;
  nombre: string;
  apellido?: string;
  cuitCuil?: string;
  fechaNacimiento?: string;
  email?: string;
  celular?: string;
  calle?: string;
  cp?: string;
  localidad?: string;
  provincia?: string;
  patente?: string;
  marca?: string;
  modelo?: string;
  anio?: number;
  tipoUso?: string;
  tieneGnc?: boolean;
  tieneGps?: boolean;
  formaPago?: string;
  tipoVivienda?: string;
  superficieCubierta?: number;
  descripcionRiesgo?: string;
  viewedAt?: string | null;
  managedAt?: string | null;
  clientId?: string | null;
  createdAt: string;
  multiQuoteOffers?: { insurer: string; coverage: string; price: number }[] | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const TIPO_CONFIG: Record<CotizacionTipo, { label: string; icon: React.ReactNode; color: string }> = {
  AUTO:  { label: 'Auto',  icon: <Car size={16} />,     color: '#3b82f6' },
  MOTO:  { label: 'Moto',  icon: <TwoWheelerIcon sx={{ fontSize: 16 }} />, color: '#8b5cf6' },
  HOGAR: { label: 'Hogar', icon: <Home size={16} />,    color: '#f59e0b' },
  OTROS: { label: 'Otros', icon: <Package size={16} />, color: '#6b7280' },
};

const PROVINCIAS = [
  'Buenos Aires', 'CABA', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba',
  'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja',
  'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan',
  'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero',
  'Tierra del Fuego', 'Tucumán',
];

const EMPTY_FORM = {
  tipo: 'AUTO' as CotizacionTipo,
  nombre: '', apellido: '', cuitCuil: '', fechaNacimiento: '',
  email: '', celular: '',
  calle: '', cp: '', localidad: '', provincia: '',
  marca: '', modelo: '', anio: '', patente: '', tipoUso: 'Particular',
  tieneGnc: false, tieneGps: false, formaPago: '',
  tipoVivienda: 'Casa', superficieCubierta: '',
  descripcionRiesgo: '',
};

const buildCotizacionPayload = (form: typeof EMPTY_FORM) => {
  const isAutoMoto = form.tipo === 'AUTO' || form.tipo === 'MOTO';
  const isHogar = form.tipo === 'HOGAR';
  const isOtros = form.tipo === 'OTROS';

  return {
    ...form,
    marca: isAutoMoto ? form.marca : null,
    modelo: isAutoMoto ? form.modelo : null,
    anio: isAutoMoto ? form.anio : null,
    patente: isAutoMoto ? form.patente : null,
    tipoUso: isAutoMoto ? form.tipoUso : null,
    tieneGnc: form.tipo === 'AUTO' ? form.tieneGnc : null,
    tieneGps: isAutoMoto ? form.tieneGps : null,
    tipoVivienda: isHogar ? form.tipoVivienda : null,
    superficieCubierta: isHogar ? form.superficieCubierta : null,
    descripcionRiesgo: isOtros ? form.descripcionRiesgo : null,
  };
};

const formatDateMask = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

const displayDateValue = (value?: string) => {
  if (!value) return '';
  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  return formatDateMask(value);
};

const removeArgentinaMobilePrefix = (nationalNumber: string) => {
  for (const areaCodeLength of [2, 3, 4]) {
    if (nationalNumber.length === 12 && nationalNumber.slice(areaCodeLength, areaCodeLength + 2) === '15') {
      return nationalNumber.slice(0, areaCodeLength) + nationalNumber.slice(areaCodeLength + 2);
    }
  }
  return nationalNumber;
};

const normalizeWhatsAppPhone = (value?: string) => {
  let digits = value?.replace(/\D/g, '') ?? '';
  if (!digits) return '';

  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);

  if (digits.startsWith('549')) return digits;

  if (digits.startsWith('54')) {
    const national = digits.slice(2);
    if (national.startsWith('9')) return digits;
    const normalizedNational = removeArgentinaMobilePrefix(national);
    if (normalizedNational.length === 10) return `549${normalizedNational}`;
    return digits;
  }

  if (digits.startsWith('15') && digits.length === 10) return `54911${digits.slice(2)}`;
  const normalizedNational = removeArgentinaMobilePrefix(digits);
  if (normalizedNational.length === 10) return `549${normalizedNational}`;

  return digits;
};

const buildCotizacionWhatsAppMessage = (cotizacion: Cotizacion, pasName: string) => {
  const fullName = [cotizacion.nombre, cotizacion.apellido].filter(Boolean).join(' ') || 'buenas';
  const tipoLabel = TIPO_CONFIG[cotizacion.tipo].label.toLowerCase();
  const vehicleDetail = [cotizacion.patente, [cotizacion.marca, cotizacion.modelo, cotizacion.anio].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(' - ');
  const homeDetail = [cotizacion.tipoVivienda, cotizacion.superficieCubierta ? `${cotizacion.superficieCubierta} m2` : '']
    .filter(Boolean)
    .join(' - ');

  const detail = cotizacion.tipo === 'AUTO' || cotizacion.tipo === 'MOTO'
    ? vehicleDetail
    : cotizacion.tipo === 'HOGAR'
      ? homeDetail
      : cotizacion.descripcionRiesgo;

  const detailText = detail ? ` (${detail})` : '';
  return `Hola ${fullName}, te contactamos por tu solicitud de cotización de ${tipoLabel}${detailText}. ¿Podés confirmarme si seguís interesado/a para avanzar? Saludos, ${pasName} - PAS Alert.`;
};

export const CotizacionesPage: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterTipo, setFilterTipo] = useState('');

  // Form
  const [formOpen, setFormOpen] = useState(false);
  const [editingCot, setEditingCot] = useState<Cotizacion | null>(null);
  const [detailCot, setDetailCot] = useState<Cotizacion | null>(null);
  const [multiCot, setMultiCot] = useState<Cotizacion | null>(null);
  const [offers, setOffers] = useState<{ insurer: string; coverage: string; price: string }[]>([]);
  const [savingOffers, setSavingOffers] = useState(false);
  const [sourceClientId, setSourceClientId] = useState<string | null>(null);

  useEffect(() => {
    const client = (location.state as { quoteClient?: any } | null)?.quoteClient;
    if (!client) return;
    setSourceClientId(client.id);
    api.cotizaciones.list().then((rows) => {
      const previous = rows.find((item) => item.clientId === client.id);
      if (previous) {
        setMultiCot(previous);
        setOffers((previous.multiQuoteOffers || []).map((offer: { insurer: string; coverage: string; price: number }) => ({ ...offer, price: String(offer.price) })));
        return;
      }
      const names = String(client.nombre || '').trim().split(/\s+/);
      setForm({ ...EMPTY_FORM, nombre: names.shift() || '', apellido: names.join(' '), cuitCuil: client.dni || '', email: client.email || '', celular: client.telefono || '', calle: client.direccion || '', cp: client.cp || '', localidad: client.localidad || '', provincia: client.provincia || '', patente: client.polizas?.find((policy: any) => policy.patente)?.patente || '' });
      setEditingCot(null);
      setFormOpen(true);
    }).catch(() => {
      const names = String(client.nombre || '').trim().split(/\s+/);
      setForm({ ...EMPTY_FORM, nombre: names.shift() || '', apellido: names.join(' '), cuitCuil: client.dni || '', email: client.email || '', celular: client.telefono || '', patente: client.polizas?.find((policy: any) => policy.patente)?.patente || '' });
      setFormOpen(true);
    });
    window.history.replaceState({}, '');
  }, [location.state]);
  const [form, setForm] = useState<typeof EMPTY_FORM>({ ...EMPTY_FORM });

  // Share link
  const [linkOpen, setLinkOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [linkTipo, setLinkTipo] = useState<CotizacionTipo>('AUTO');

  const userId = (() => {
    try { return JSON.parse(atob(localStorage.getItem('pas_token')?.split('.')[1] ?? '')).userId ?? ''; }
    catch { return ''; }
  })();

  const publicBase = window.location.origin;
  const publicLink = `${publicBase}/cotizar/${userId}/${linkTipo.toLowerCase()}`;

  const loadData = useCallback(async () => {
    try {
      const data = await api.cotizaciones.list({ tipo: filterTipo, search });
      setCotizaciones(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [search, filterTipo]);

  useEffect(() => { loadData(); }, [loadData]);

  const setF = (key: keyof typeof EMPTY_FORM, value: any) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const openCreate = () => {
    setEditingCot(null);
    setSourceClientId(null);
    setForm(
      DEBUG
        ? { ...EMPTY_FORM, ...(debugData.cotizacion as Partial<typeof EMPTY_FORM>) }
        : { ...EMPTY_FORM }
    );
    setFormOpen(true);
  };

  const openEdit = (c: Cotizacion) => {
    setEditingCot(c);
    setForm({
      tipo: c.tipo,
      nombre: c.nombre,
      apellido: c.apellido ?? '',
      cuitCuil: c.cuitCuil ?? '',
      fechaNacimiento: displayDateValue(c.fechaNacimiento),
      email: c.email ?? '',
      celular: c.celular ?? '',
      calle: c.calle ?? '',
      cp: c.cp ?? '',
      localidad: c.localidad ?? '',
      provincia: c.provincia ?? '',
      marca: c.marca ?? '',
      modelo: c.modelo ?? '',
      anio: c.anio ? String(c.anio) : '',
      patente: c.patente ?? '',
      tipoUso: c.tipoUso ?? 'Particular',
      tieneGnc: c.tieneGnc ?? false,
      tieneGps: c.tieneGps ?? false,
      formaPago: c.formaPago ?? '',
      tipoVivienda: c.tipoVivienda ?? 'Casa',
      superficieCubierta: c.superficieCubierta ? String(c.superficieCubierta) : '',
      descripcionRiesgo: c.descripcionRiesgo ?? '',
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    const payload = buildCotizacionPayload(form);
    try {
      if (editingCot) {
        await api.cotizaciones.update(editingCot.id, payload);
      } else {
        const created = await api.cotizaciones.create({ ...payload, clientId: sourceClientId });
        if (sourceClientId) { setMultiCot(created); setOffers([]); }
      }
      setFormOpen(false);
      loadData();
    } catch (err: any) { alert(err.message); }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('¿Eliminar esta cotización?')) return;
    try { await api.cotizaciones.delete(id); loadData(); }
    catch (err: any) { alert(err.message); }
  };

  const handleExport = async () => {
    try {
      const blob = await api.cotizaciones.export({ tipo: filterTipo });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Cotizaciones_PAS_Alert.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) { alert(err.message); }
  };

  const handleExportPdf = () => printTableReport('Cotizaciones', cotizaciones, [
    { label: 'Tipo', value: (c) => TIPO_CONFIG[c.tipo].label }, { label: 'Cliente', value: (c) => `${c.nombre} ${c.apellido || ''}` },
    { label: 'CUIT/CUIL', value: (c) => c.cuitCuil }, { label: 'Contacto', value: (c) => `${c.celular || ''} ${c.email || ''}` },
    { label: 'Ubicación', value: (c) => `${c.localidad || ''} ${c.provincia || ''} ${c.cp || ''}` }, { label: 'Estado', value: (c) => c.clientId ? 'Ya gestionado' : 'Pendiente de gestión' },
  ]);

  const convertToClient = async (cotizacion: Cotizacion) => {
    try {
      const result = await api.cotizaciones.convertToClient(cotizacion.id);
      setCotizaciones((rows) => rows.map((row) => row.id === cotizacion.id ? { ...row, clientId: result.client?.id, managedAt: new Date().toISOString(), viewedAt: row.viewedAt || new Date().toISOString() } : row));
      window.dispatchEvent(new Event('pas-alert:refresh-counts'));
    } catch (error: any) { alert(error.message); }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleWhatsApp = (cotizacion: Cotizacion) => {
    markViewed(cotizacion);
    const phone = normalizeWhatsAppPhone(cotizacion.celular);
    if (!phone) return;
    const pasName = user?.nombre || 'Tu Productor';
    const message = buildCotizacionWhatsAppMessage(cotizacion, pasName);
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const handleEmailClick = (email?: string) => {
    if (!email) return;
    window.open(`mailto:${email}`);
  };

  const markViewed = async (cotizacion: Cotizacion) => {
    if (cotizacion.viewedAt) return;
    setCotizaciones((items) => items.map((item) => item.id === cotizacion.id ? { ...item, viewedAt: new Date().toISOString() } : item));
    try {
      await api.cotizaciones.markViewed(cotizacion.id);
      window.dispatchEvent(new Event('pas-alert:refresh-counts'));
    } catch (error) {
      console.error(error);
    }
  };

  const isAutoMoto = form.tipo === 'AUTO' || form.tipo === 'MOTO';
  const isHogar = form.tipo === 'HOGAR';
  const isOtros = form.tipo === 'OTROS';

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ minWidth: 0, maxWidth: '100%' }}>
      {/* Header */}
      <Box sx={{
        mb: 4,
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        justifyContent: 'space-between',
        alignItems: { xs: 'stretch', md: 'flex-start' },
        gap: 2,
        minWidth: 0,
      }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, overflowWrap: 'anywhere' }}>Cotizaciones</Typography>
          <Typography variant="body1" color="text.secondary">
            Gestioná solicitudes de cotización manuales y desde tu link público.
          </Typography>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, max-content)' }, gap: 1.5, justifyContent: { xs: 'stretch', md: 'flex-end' }, minWidth: 0 }}>
          <Button variant="outlined" startIcon={<Link2 size={20} />} onClick={() => setLinkOpen(true)} sx={{ minWidth: 0, whiteSpace: 'normal', lineHeight: 1.25 }}>
            Compartir Link
          </Button>
          <Button variant="outlined" startIcon={<Download size={20} />} onClick={handleExport} sx={{ minWidth: 0, whiteSpace: 'normal', lineHeight: 1.25 }}>
            Exportar Excel
          </Button>
          <Button variant="outlined" color="error" startIcon={<FileDown size={20} />} onClick={handleExportPdf}>Exportar PDF</Button>
          <Button variant="contained" startIcon={<Plus size={20} />} onClick={openCreate} sx={{ minWidth: 0, whiteSpace: 'normal', lineHeight: 1.25, borderRadius: 3, gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
            Nueva Cotización
          </Button>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}><Button variant={!filterTipo ? 'contained' : 'outlined'} onClick={() => setFilterTipo('')}>Todos</Button>{Object.entries(TIPO_CONFIG).map(([key, item]) => <Button key={key} variant={filterTipo === key ? 'contained' : 'outlined'} onClick={() => setFilterTipo(key)}>{item.label}</Button>)}</Box>

      {/* Filters */}
      <Card sx={{ mb: 3, borderRadius: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth size="small" placeholder="Buscar por nombre, patente, email..."
                value={search} onChange={e => setSearch(e.target.value)}
                InputProps={{ startAdornment: <InputAdornment position="start"><Search size={18} /></InputAdornment> }}
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Tipo de Seguro</InputLabel>
                <Select label="Tipo de Seguro" value={filterTipo} onChange={e => setFilterTipo(e.target.value)}>
                  <MenuItem value="">Todos</MenuItem>
                  {Object.entries(TIPO_CONFIG).map(([k, v]) => (
                    <MenuItem key={k} value={k}>{v.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            {(search || filterTipo) && (
              <Grid item xs={12} md={2}>
                <Button size="small" onClick={() => { setSearch(''); setFilterTipo(''); }}>Limpiar</Button>
              </Grid>
            )}
          </Grid>
        </CardContent>
      </Card>

      {/* Table */}
      <TableContainer component={Paper} sx={{ borderRadius: '8px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
        <Table>
          <TableHead>
            <TableRow sx={{ bgcolor: 'primary.main' }}>
              {['Tipo', 'Cliente / Estado', 'Detalle', 'Contacto', 'Ubicación / C.P.', 'Acciones'].map(h => (
                <TableCell key={h} sx={{ color: 'white', fontWeight: 700, textAlign: h === 'Acciones' ? 'right' : 'left', minWidth: h === 'Acciones' ? 220 : undefined }}>{h}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {cotizaciones.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                  No hay cotizaciones registradas
                </TableCell>
              </TableRow>
            ) : cotizaciones.map(c => {
              const tc = TIPO_CONFIG[c.tipo];
              const hasVehicleData = (c.tipo === 'AUTO' || c.tipo === 'MOTO') && (c.patente || c.marca || c.modelo || c.anio);
              const hasHomeData = c.tipo === 'HOGAR' && (c.tipoVivienda || c.superficieCubierta);
              const hasOtherData = c.tipo === 'OTROS' && c.descripcionRiesgo;
              return (
                <TableRow key={c.id} hover onClick={() => { setDetailCot(c); markViewed(c); }} sx={{ cursor: 'pointer', '& > td': { bgcolor: c.clientId ? 'rgba(35, 196, 155, .11)' : 'background.paper' }, borderLeft: `5px solid ${c.clientId ? '#23c49b' : '#f4a300'}` }}>
                  <TableCell>
                    <Chip
                      label={tc.label} size="small" icon={tc.icon as any}
                      sx={{ bgcolor: tc.color + '20', color: tc.color, fontWeight: 600, fontSize: 11 }}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>{c.nombre} {c.apellido ?? ''}</Typography>
                    {c.cuitCuil && <Typography variant="caption" color="text.secondary" display="block">{c.cuitCuil}</Typography>}
                    <Chip size="small" color={c.clientId ? 'success' : 'warning'} label={c.clientId ? 'Ya Gestionado' : 'Pendiente de Gestión'} sx={{ mt: .5, fontWeight: 800 }} />
                  </TableCell>
                  <TableCell>
                    {hasVehicleData && (
                      <Typography variant="body2">
                        {[c.patente, [c.marca, c.modelo, c.anio].filter(Boolean).join(' ')].filter(Boolean).join(' — ')}
                      </Typography>
                    )}
                    {hasHomeData && <Typography variant="body2">{c.tipoVivienda}{c.superficieCubierta ? ` · ${c.superficieCubierta} m²` : ''}</Typography>}
                    {hasOtherData && <Typography variant="body2" noWrap sx={{ maxWidth: 200 }}>{c.descripcionRiesgo}</Typography>}
                    {!hasVehicleData && !hasHomeData && !hasOtherData && '—'}
                  </TableCell>
                  <TableCell>{c.celular && <Typography variant="body2">☎ {c.celular}</Typography>}{c.email && <Typography variant="caption" color="text.secondary">✉ {c.email}</Typography>}</TableCell>
                  <TableCell><Typography fontWeight={700}>{c.localidad || '-'}</Typography><Typography variant="caption" color="text.secondary" display="block">{c.provincia || '-'}</Typography>{c.cp && <Chip size="small" variant="outlined" label={`C.P.: ${c.cp}`} />}</TableCell>
                  <TableCell sx={{ textAlign: 'right', minWidth: 220 }}>
                    {!c.clientId && <Button size="small" color="success" variant="contained" startIcon={<UserPlus size={15} />} onClick={(event) => { event.stopPropagation(); convertToClient(c); }} sx={{ mb: .5 }}>Cargar Cliente</Button>}
                    {c.clientId && <Button size="small" color="success" variant="outlined" onClick={(event) => { event.stopPropagation(); window.location.href = '/clientes'; }} sx={{ mb: .5 }}>Ver Cliente</Button>}
                    <Button size="small" variant="outlined" onClick={(event) => { event.stopPropagation(); setMultiCot(c); setOffers((c.multiQuoteOffers || []).map((offer) => ({ ...offer, price: String(offer.price) }))); }} sx={{ mb: .5, ml: .5 }}>Multicotizador</Button>
                    <ListingActions
                      onView={() => { setDetailCot(c); markViewed(c); }}
                      onWhatsApp={() => handleWhatsApp(c)}
                      onEmail={() => handleEmailClick(c.email)}
                      onEdit={() => { markViewed(c); openEdit(c); }}
                      onDelete={() => handleDelete(c.id)}
                      disableWhatsApp={!c.celular}
                      disableEmail={!c.email}
                      whatsappTitle={c.celular ? '' : 'Sin celular'}
                      emailTitle={c.email ? '' : 'Sin email'}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={Boolean(multiCot)} onClose={() => setMultiCot(null)} maxWidth="md" fullWidth>
        <DialogTitle>Comparar propuestas · {multiCot?.nombre} {multiCot?.apellido}</DialogTitle>
        <DialogContent dividers>
          <Alert severity="info" sx={{ mb: 2 }}>Ingresá las propuestas recibidas de las aseguradoras. La comparación automática de tarifas estará disponible cuando se habiliten sus integraciones.</Alert>
          {multiCot && <Typography sx={{ mb: 2 }}><strong>Riesgo:</strong> {[multiCot.marca, multiCot.modelo, multiCot.anio, multiCot.patente].filter(Boolean).join(' · ') || multiCot.descripcionRiesgo || TIPO_CONFIG[multiCot.tipo].label}</Typography>}
          {offers.map((offer, index) => <Box key={index} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.4fr 1.4fr 1fr auto' }, gap: 1, mb: 1.5 }}>
            <TextField label="Aseguradora" size="small" value={offer.insurer} onChange={(event) => setOffers((current) => current.map((row, i) => i === index ? { ...row, insurer: event.target.value } : row))} />
            <TextField label="Cobertura" size="small" value={offer.coverage} onChange={(event) => setOffers((current) => current.map((row, i) => i === index ? { ...row, coverage: event.target.value } : row))} />
            <TextField label="Precio mensual" size="small" inputMode="decimal" value={offer.price} onChange={(event) => setOffers((current) => current.map((row, i) => i === index ? { ...row, price: event.target.value.replace(/[^\d.,]/g, '') } : row))} />
            <Button color="error" onClick={() => setOffers((current) => current.filter((_, i) => i !== index))}>Quitar</Button>
          </Box>)}
          <Button startIcon={<Plus size={16} />} onClick={() => setOffers((current) => [...current, { insurer: '', coverage: 'Responsabilidad civil', price: '' }])}>Agregar propuesta</Button>
          {Array.from(new Set(offers.map((offer) => offer.coverage.trim()).filter(Boolean))).map((coverage) => {
            const cheapest = offers.filter((offer) => offer.coverage.trim() === coverage && Number(offer.price.replace(',', '.')) > 0)
              .sort((a, b) => Number(a.price.replace(',', '.')) - Number(b.price.replace(',', '.')))[0];
            return <Typography key={coverage} sx={{ mt: 1.5, fontWeight: 800 }}>{coverage}: {cheapest ? `★ ${cheapest.insurer} · $ ${cheapest.price}` : 'Pendiente de precios'}</Typography>;
          })}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMultiCot(null)}>Cerrar</Button>
          <Button onClick={() => { if (!multiCot) return; printTableReport(`Comparativa para ${multiCot.nombre} ${multiCot.apellido || ''}`, offers, [{ label: 'Aseguradora', value: (row) => row.insurer }, { label: 'Cobertura', value: (row) => row.coverage }, { label: 'Precio mensual', value: (row) => `$ ${row.price}` }], { nombre: user?.nombre, email: user?.email, telefono: user?.telefono, avatar: user?.avatar }); }}>Exportar PDF</Button>
          <Button variant="contained" disabled={savingOffers} onClick={async () => {
            if (!multiCot) return;
            const payload = offers.map((offer) => ({ insurer: offer.insurer.trim(), coverage: offer.coverage.trim(), price: Number(offer.price.replace(',', '.')) }));
            if (payload.some((offer) => !offer.insurer || !offer.coverage || !Number.isFinite(offer.price) || offer.price <= 0)) { alert('Completá aseguradora, cobertura y precio válido en cada propuesta.'); return; }
            setSavingOffers(true);
            try { await api.cotizaciones.saveOffers(multiCot.id, payload); await loadData(); setMultiCot(null); } catch (error: any) { alert(error.message || 'No se pudieron guardar las ofertas.'); } finally { setSavingOffers(false); }
          }}>Guardar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(detailCot)} onClose={() => setDetailCot(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Detalle de la cotización</DialogTitle>
        <DialogContent dividers>
          {detailCot && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              {([
                ['Solicitante', [detailCot.nombre, detailCot.apellido].filter(Boolean).join(' ')],
                ['Tipo', TIPO_CONFIG[detailCot.tipo].label],
                ['DNI / CUIT', detailCot.cuitCuil],
                ['Nacimiento', displayDateValue(detailCot.fechaNacimiento)],
                ['Teléfono', detailCot.celular], ['Email', detailCot.email],
                ['Dirección', [detailCot.calle, detailCot.localidad, detailCot.provincia, detailCot.cp].filter(Boolean).join(', ')],
                ['Vehículo', [detailCot.marca, detailCot.modelo, detailCot.anio].filter(Boolean).join(' ')],
                ['Patente', detailCot.patente], ['Uso', detailCot.tipoUso],
                ['GNC', detailCot.tieneGnc ? 'Sí' : 'No'], ['GPS', detailCot.tieneGps ? 'Sí' : 'No'],
                ['Forma de pago', detailCot.formaPago], ['Vivienda', detailCot.tipoVivienda],
                ['Superficie', detailCot.superficieCubierta ? `${detailCot.superficieCubierta} m²` : ''],
                ['Riesgo', detailCot.descripcionRiesgo],
              ] as [string, unknown][]).filter(([, value]) => value !== '' && value != null).map(([label, value]) => (
                <Box key={label}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{String(value)}</Typography></Box>
              ))}
            </Box>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setDetailCot(null)}>Cerrar</Button><Button onClick={() => { if (detailCot) openEdit(detailCot); setDetailCot(null); }}>Modificar</Button></DialogActions>
      </Dialog>

      {/* ─── Form Dialog ─────────────────────────────────────────────────────── */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingCot ? 'Editar Cotización' : 'Nueva Cotización'}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            {/* Tipo selector */}
            <Grid item xs={12}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>Tipo de Seguro</Typography>
              <ToggleButtonGroup
                exclusive value={form.tipo}
                onChange={(_, v) => v && setF('tipo', v)}
                size="small"
              >
                {Object.entries(TIPO_CONFIG).map(([k, v]) => (
                  <ToggleButton key={k} value={k} sx={{ gap: 1 }}>
                    {v.icon} {v.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Grid>

            <Grid item xs={12}><Divider><Typography variant="caption" color="text.secondary">Datos Personales</Typography></Divider></Grid>

            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Nombre *" size="small" value={form.nombre} onChange={e => setF('nombre', e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Apellido" size="small" value={form.apellido} onChange={e => setF('apellido', e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="CUIT/CUIL" size="small" value={form.cuitCuil} onChange={e => setF('cuitCuil', e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Fecha de Nacimiento" placeholder="dd/mm/aaaa" size="small" value={form.fechaNacimiento} onChange={e => setF('fechaNacimiento', formatDateMask(e.target.value))} inputProps={{ inputMode: 'numeric', maxLength: 10 }} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Email" size="small" type="email" value={form.email} onChange={e => setF('email', e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Celular" size="small" value={form.celular} onChange={e => setF('celular', e.target.value)} />
            </Grid>

            <Grid item xs={12}><Divider><Typography variant="caption" color="text.secondary">Dirección</Typography></Divider></Grid>

            <Grid item xs={12} sm={4}>
              <TextField fullWidth label="Calle" size="small" value={form.calle} onChange={e => setF('calle', e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={2}>
              <TextField fullWidth label="CP" size="small" value={form.cp} onChange={e => setF('cp', e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField fullWidth label="Localidad" size="small" value={form.localidad} onChange={e => setF('localidad', e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Provincia</InputLabel>
                <Select label="Provincia" value={form.provincia} onChange={e => setF('provincia', e.target.value)}>
                  {PROVINCIAS.map(p => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>

            {/* Auto/Moto fields */}
            {isAutoMoto && (
              <>
                <Grid item xs={12}><Divider><Typography variant="caption" color="text.secondary">Datos del Vehículo</Typography></Divider></Grid>
                <Grid item xs={12} sm={4}>
                  <TextField fullWidth label="Marca" size="small" value={form.marca} onChange={e => setF('marca', e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField fullWidth label="Modelo" size="small" value={form.modelo} onChange={e => setF('modelo', e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={2}>
                  <TextField fullWidth label="Año" size="small" type="number" value={form.anio} onChange={e => setF('anio', e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={2}>
                  <TextField fullWidth label="Patente" size="small" value={form.patente} onChange={e => setF('patente', e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Tipo de Uso</InputLabel>
                    <Select label="Tipo de Uso" value={form.tipoUso} onChange={e => setF('tipoUso', e.target.value)}>
                      <MenuItem value="Particular">Particular</MenuItem>
                      <MenuItem value="Comercial">Comercial</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                {form.tipo === 'AUTO' && (
                  <Grid item xs={12} sm={4}>
                    <TextField select fullWidth size="small" label="GNC" value={form.tieneGnc ? 'SI' : 'NO'} onChange={e => setF('tieneGnc', e.target.value === 'SI')}>
                      <MenuItem value="SI">Sí</MenuItem>
                      <MenuItem value="NO">No</MenuItem>
                    </TextField>
                  </Grid>
                )}
                <Grid item xs={12} sm={4}>
                  <TextField select fullWidth size="small" label="GPS / Rastreador" value={form.tieneGps ? 'SI' : 'NO'} onChange={e => setF('tieneGps', e.target.value === 'SI')}>
                    <MenuItem value="SI">Sí</MenuItem>
                    <MenuItem value="NO">No</MenuItem>
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Forma de Pago Preferida</InputLabel>
                    <Select label="Forma de Pago Preferida" value={form.formaPago} onChange={e => setF('formaPago', e.target.value)}>
                      <MenuItem value="Débito CBU">Débito por CBU</MenuItem>
                      <MenuItem value="Tarjeta">Tarjeta</MenuItem>
                      <MenuItem value="Cupón">Cupón</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </>
            )}

            {/* Hogar fields */}
            {isHogar && (
              <>
                <Grid item xs={12}><Divider><Typography variant="caption" color="text.secondary">Datos de la Vivienda</Typography></Divider></Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Tipo de Vivienda</InputLabel>
                    <Select label="Tipo de Vivienda" value={form.tipoVivienda} onChange={e => setF('tipoVivienda', e.target.value)}>
                      {['Casa', 'Departamento', 'PH', 'Otro'].map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth label="Superficie Cubierta (m²)" size="small" type="number"
                    value={form.superficieCubierta} onChange={e => setF('superficieCubierta', e.target.value)}
                  />
                </Grid>
              </>
            )}

            {/* Otros fields */}
            {isOtros && (
              <>
                <Grid item xs={12}><Divider><Typography variant="caption" color="text.secondary">Descripción del Riesgo</Typography></Divider></Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth label="Describí el bien o riesgo a asegurar"
                    size="small" multiline rows={3}
                    value={form.descripcionRiesgo} onChange={e => setF('descripcionRiesgo', e.target.value)}
                  />
                </Grid>
              </>
            )}
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setFormOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleSave}>
            {editingCot ? 'Guardar Cambios' : 'Crear Cotización'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ─── Share Link Dialog ───────────────────────────────────────────────── */}
      <Dialog open={linkOpen} onClose={() => setLinkOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Link2 size={20} /> Compartir Link de Cotización
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Compartí este link con tus clientes para que puedan solicitar una cotización sin necesitar crear una cuenta.
          </Typography>

          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom>Tipo de seguro pre-seleccionado:</Typography>
            <ToggleButtonGroup exclusive value={linkTipo} onChange={(_, v) => v && setLinkTipo(v)} size="small">
              {Object.entries(TIPO_CONFIG).map(([k, v]) => (
                <ToggleButton key={k} value={k} sx={{ gap: 1 }}>{v.icon} {v.label}</ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Box>

          <Card sx={{ bgcolor: '#f8fafc', borderRadius: 2, p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography
                variant="body2" fontFamily="monospace"
                sx={{ flex: 1, wordBreak: 'break-all', color: 'primary.main' }}
              >
                {publicLink}
              </Typography>
              <Button
                size="small" variant="contained"
                startIcon={copied ? <Check size={16} /> : <Copy size={16} />}
                onClick={handleCopyLink}
                color={copied ? 'success' : 'primary'}
              >
                {copied ? 'Copiado' : 'Copiar'}
              </Button>
            </Box>
          </Card>

          <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <QrCode size={16} /> Código QR
            </Typography>
            <Box sx={{ p: 1.5, bgcolor: 'white', borderRadius: 2, border: '1px solid', borderColor: 'divider', display: 'inline-block' }}>
              <Box
                component="img"
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(publicLink)}`}
                alt="QR Code"
                sx={{ display: 'block', width: 180, height: 180 }}
              />
            </Box>
            <Typography variant="caption" color="text.secondary">Escaneá con el celular para abrir el formulario</Typography>
          </Box>

          <Alert severity="info" sx={{ mt: 2 }}>
            También podés compartir <b>/cotizar/{'{'}userId{'}'}</b> para que el cliente elija el tipo.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLinkOpen(false)}>Cerrar</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={copied}
        autoHideDuration={2000}
        onClose={() => setCopied(false)}
        message="Link copiado al portapapeles"
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Box>
  );
};
