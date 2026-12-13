import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Box, Button, CircularProgress, Typography } from '@mui/material';

type Producer = { id: string; nombre: string; telefono?: string; email?: string; direccion?: string; avatar?: string; matriculaPas?: string };

export function PublicProducerPage() {
  const { userId } = useParams();
  const [producer, setProducer] = useState<Producer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/profile/public/${encodeURIComponent(userId || '')}`)
      .then((response) => response.ok ? response.json() : null)
      .then(setProducer)
      .finally(() => setLoading(false));
  }, [userId]);

  if (loading) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;
  if (!producer) return <Box sx={{ p: 6 }}><Typography variant="h4">Productor no encontrado</Typography></Box>;

  const whatsapp = producer.telefono?.replace(/\D/g, '');
  return <Box sx={{ minHeight: '100vh', bgcolor: '#f5f3ea', color: '#12234c', fontFamily: 'Manrope, sans-serif' }}>
    <Box component="header" sx={{ maxWidth: 1080, mx: 'auto', px: 3, py: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <Box component="img" src="/assets/pasalert.png" alt="PAS Alert" sx={{ width: 145 }} />
      <Typography sx={{ fontWeight: 800 }}>Tu cobertura, con una persona detrás.</Typography>
    </Box>
    <Box component="main" sx={{ maxWidth: 1080, mx: 'auto', px: 3, py: { xs: 6, md: 10 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.5fr 1fr' }, alignItems: 'center', gap: 6 }}>
      <Box>
        <Typography sx={{ color: '#006b7b', fontWeight: 900, letterSpacing: 2 }}>PRODUCTOR ASESOR DE SEGUROS</Typography>
        <Typography component="h1" sx={{ fontSize: { xs: 42, md: 60 }, lineHeight: 1.07, fontWeight: 900, mt: 2 }}>{producer.nombre}</Typography>
        <Typography sx={{ fontSize: 20, mt: 3, maxWidth: 580 }}>Te ayudo a encontrar una cobertura que responda cuando más la necesitás. Contame qué querés asegurar y me pondré en contacto.</Typography>
        {producer.matriculaPas && <Typography sx={{ mt: 2, color: '#53647a' }}>Matrícula PAS: {producer.matriculaPas}</Typography>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 4 }}>
          <Button href={`/cotizar/${producer.id}`} variant="contained" size="large" sx={{ bgcolor: '#063f53', fontWeight: 800 }}><i className="fa-solid fa-file-signature" style={{ marginRight: 10 }} />Solicitar cotización</Button>
          {whatsapp && <Button href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" variant="outlined" size="large" sx={{ fontWeight: 800 }}><i className="fa-brands fa-whatsapp" style={{ marginRight: 10 }} />WhatsApp</Button>}
        </Box>
      </Box>
      <Box sx={{ bgcolor: '#082f47', borderRadius: '36px 36px 120px 36px', p: 4, color: 'white', minHeight: 360, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '25px 25px 0 #d3e4dd' }}>
        {producer.avatar ? <Box component="img" src={producer.avatar} alt={producer.nombre} sx={{ width: 128, height: 128, borderRadius: '50%', objectFit: 'cover', border: '4px solid #9bd5c3' }} /> : <i className="fa-solid fa-shield-heart" style={{ fontSize: 76, color: '#9bd5c3' }} />}
        <Box><Typography variant="h5" fontWeight={900}>Hablemos de tu tranquilidad</Typography>{producer.email && <Typography sx={{ mt: 2, overflowWrap: 'anywhere' }}>{producer.email}</Typography>}{producer.telefono && <Typography sx={{ mt: 1 }}>{producer.telefono}</Typography>}{producer.direccion && <Typography sx={{ mt: 1 }}>{producer.direccion}</Typography>}</Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 3 }}><Box component="img" src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(`${window.location.origin}/cotizar/${producer.id}`)}`} alt="QR para solicitar cotización" sx={{ width: 96, height: 96, bgcolor: 'white', p: .5, borderRadius: 2 }} /><Typography variant="body2">Escaneá para pedir una cotización</Typography></Box>
      </Box>
    </Box>
    <Box component="footer" sx={{ textAlign: 'center', py: 4, px: 3, color: '#61717e' }}>Hecho por <a href="https://zigodev.com.ar" target="_blank" rel="noopener noreferrer">zigodev</a></Box>
  </Box>;
}
