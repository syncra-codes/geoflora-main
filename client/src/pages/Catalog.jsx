import { Box, Button, Paper, Typography } from '@mui/material'
import { Link } from 'react-router-dom'

export default function Catalog() {
  return (
    <Box sx={{ p: 2 }}>
      <Paper sx={{ p: 3 }}>
        <Typography variant="h5">Medicinal Flora Catalog</Typography>
        <Typography color="text.secondary">Full CRUD management of botanical records and cultivation guides.</Typography>
        <Button component={Link} to="/catalog/oleander/edit" variant="outlined" sx={{ mt: 2 }}>
          Edit Oleander sample
        </Button>
        <Button component={Link} to="/admin/review" variant="outlined" sx={{ mt: 2, ml: 1 }}>
          Open Admin review
        </Button>
      </Paper>
    </Box>
  )
}
