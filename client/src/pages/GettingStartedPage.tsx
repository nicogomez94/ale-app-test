import { Box, Button, Card, CardContent, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

const steps = [
  { title: '1. Completá tu perfil', body: 'Cargá tu teléfono, correo, dirección y foto. Esos datos aparecen en tu página pública y permiten que te contacten.', path: '/perfil', action: 'Ir a mi perfil' },
  { title: '2. Cargá tus clientes', body: 'Registrá sus datos de contacto una vez. Podés corregirlos después desde la ficha del cliente.', path: '/clientes', action: 'Ir a clientes' },
  { title: '3. Agregá las pólizas', body: 'Cargá aseguradora, vigencia y datos del riesgo. El panel te ayuda a seguir vencimientos y contactar a cada cliente.', path: '/polizas', action: 'Cargar póliza' },
  { title: '4. Prepará cotizaciones', body: 'Creá una cotización para un cliente. En autos y motos gestionados, el botón verde abre el multicotizador. Revisá los datos antes de comparar.', path: '/cotizaciones', action: 'Ir a cotizaciones' },
  { title: '5. Compará y compartí', body: 'Seleccioná las compañías disponibles, revisá coberturas y precios, y descargá el PDF. Las tarifas de prueba están marcadas y no tienen validez comercial.', path: '/cotizaciones', action: 'Ver cotizaciones' },
  { title: '6. Compartí tu página', body: 'Tu página pública muestra tus datos de contacto y un botón para solicitar cotizaciones. Mantené tu teléfono actualizado en Perfil.', path: '/perfil', action: 'Configurar mi página' },
];

export function GettingStartedPage() {
  return <Box sx={{ maxWidth: 1050, mx: 'auto', p: { xs: 2, md: 4 } }}>
    <Typography variant="h4" fontWeight={900}>Empezá a usar PAS Alert</Typography>
    <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>Una guía práctica para preparar tu cartera y cotizar.</Typography>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
      {steps.map((step) => <Card key={step.title} variant="outlined" sx={{ height: '100%' }}><CardContent sx={{ p: 3 }}>
        <Typography variant="h6" fontWeight={800}>{step.title}</Typography>
        <Typography sx={{ mt: 1, mb: 2 }}>{step.body}</Typography>
        <Button component={Link} to={step.path} variant="outlined" size="small">{step.action}</Button>
      </CardContent></Card>)}
    </Box>
  </Box>;
}
