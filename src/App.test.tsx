import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('Frontend initialization', () => {
  it('renders the SmartLogi startup page', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'SmartLogi SDMS' })).toBeInTheDocument()
    expect(screen.getByText('Frontend ready')).toBeInTheDocument()
  })
})
