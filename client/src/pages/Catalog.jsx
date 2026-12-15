import { Link } from 'react-router-dom'
import StaffShell from '../components/StaffShell'
import { initialDraft } from './plant-editor/oleander'

export default function Catalog() {
  return (
    <StaffShell area="Plant Data">
      <header>
        <h1>Plant Data</h1>
        <p>Open the Oleander sample to edit the draft or walk through Admin review.</p>
      </header>
      <p><Link className="staff-button staff-primary" to="/catalog/new">Add plant</Link></p>
      <section className="staff-panel staff-evidence-row" aria-labelledby="catalog-sample">
        <div>
          <h2 className="staff-panel-title" id="catalog-sample">{initialDraft.english}</h2>
          <p className="staff-scientific">{initialDraft.scientific}</p>
        </div>
        <div className="staff-button-row">
          <Link className="staff-button staff-primary" to="/catalog/oleander/edit">Edit Oleander sample</Link>
          <Link className="staff-button" to="/admin/review">Open Admin review</Link>
        </div>
      </section>
    </StaffShell>
  )
}
