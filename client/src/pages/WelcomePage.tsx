import { Box, Button, Typography } from '@mui/material';

export function WelcomePage() {
  return <Box sx={{ minHeight: '100vh', bgcolor: '#f4f2e9', color: '#102b41', fontFamily: 'Manrope, sans-serif', overflow: 'hidden' }}>
    <Box component="header" sx={{ maxWidth: 1160, mx: 'auto', px: 3, py: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <Box component="img" src="/assets/pasalert.png" alt="PAS Alert" sx={{ width: 148 }} />
      <Button href="/ingresar" variant="outlined" sx={{ fontWeight: 900 }}>Ingresar</Button>
    </Box>
    <Box component="main" sx={{ maxWidth: 1160, mx: 'auto', px: 3, minHeight: { md: 'calc(100vh - 180px)' }, py: { xs: 7, md: 6 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.25fr 1fr' }, gap: 5, alignItems: 'center' }}>
      <Box>
        <Typography sx={{ color: '#006978', fontWeight: 900, letterSpacing: 2 }}>HECHO PARA PRODUCTORES DE SEGUROS</Typography>
        <Typography component="h1" sx={{ fontWeight: 900, fontSize: { xs: 46, md: 65 }, lineHeight: 1.06, mt: 2 }}>Tu cartera, siempre a la vista.</Typography>
        <Typography sx={{ fontSize: 20, mt: 3, maxWidth: 600 }}>Clientes, pólizas, vencimientos, cotizaciones y comisiones en un solo lugar. Más claridad para trabajar y más tiempo para asesorar.</Typography>
        <Button href="/ingresar" variant="contained" size="large" sx={{ mt: 4, bgcolor: '#073e51', fontWeight: 900, px: 4 }}>Empezar con PAS Alert <i className="fa-solid fa-arrow-right" style={{ marginLeft: 12 }} /></Button>
      </Box>
      <Box sx={{ display: { xs: 'none', md: 'block' }, position: 'relative', bgcolor: '#0c3e51', color: 'white', p: 5, borderRadius: '120px 30px 30px 30px', boxShadow: '24px 24px 0 #cae3d9' }}>
        <i className="fa-solid fa-chart-line" style={{ fontSize: 64, color: '#9fe1c7' }} />
        <Typography variant="h4" fontWeight={900} sx={{ mt: 7 }}>Todo lo importante, ordenado.</Typography>
        <Box sx={{ display: 'grid', gap: 2, mt: 3 }}>{['Alertas de vencimiento', 'Cotizaciones compartibles', 'Control de comisiones'].map((item) => <Typography key={item} sx={{ fontWeight: 700 }}><i className="fa-solid fa-circle-check" style={{ color: '#9fe1c7', marginRight: 12 }} />{item}</Typography>)}</Box>
      </Box>
    </Box>
    <Box component="section" sx={{ maxWidth: 1160, mx: 'auto', px: 3, py: { xs: 5, md: 7 } }}>
      <Typography component="h2" sx={{ fontSize: { xs: 28, md: 36 }, fontWeight: 900 }}>Empezar es simple</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2, mt: 3 }}>
        {[
          { icon: 'fa-file-circle-plus', title: 'Recibí una cotización', text: 'Compartí tu enlace o cargá una solicitud desde el sistema.' },
          { icon: 'fa-address-card', title: 'Completá la ficha', text: 'Revisá los datos del cliente y mantené el contacto en un solo lugar.' },
          { icon: 'fa-shield-halved', title: 'Sumá la póliza', text: 'Registrá cobertura, pago y vencimiento para seguirla desde el panel.' },
        ].map((step) => <Box key={step.title} sx={{ p: 3, bgcolor: '#e4eae4', borderRadius: 3 }}><i className={`fa-solid ${step.icon}`} style={{ color: '#006978', fontSize: 28 }} /><Typography variant="h6" fontWeight={900} sx={{ mt: 2 }}>{step.title}</Typography><Typography sx={{ mt: 1 }}>{step.text}</Typography></Box>)}
      </Box>
    </Box>
    <Box component="footer" sx={{ textAlign: 'center', py: 4, px: 3, color: '#61717e' }}>Hecho por <a href="https://zigodev.com.ar" target="_blank" rel="noopener noreferrer">zigodev</a></Box>
  </Box>;
}
