import BudgetCalculator from '../../components/engage/BudgetCalculator'

export default function BudgetPage() {
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="mb-4 text-4xl text-primary">Trip budget calculator</h1>
      <BudgetCalculator />
    </div>
  )
}
