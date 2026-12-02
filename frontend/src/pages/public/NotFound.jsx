import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="container-page py-24 text-center">
      <h1 className="text-5xl text-primary">404</h1>
      <p className="mt-2">This page could not be found.</p>
      <Link to="/" className="mt-4 inline-block text-secondary underline">Back to home</Link>
    </section>
  )
}
