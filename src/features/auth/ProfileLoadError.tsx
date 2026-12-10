import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import { useAuth } from '../../context/useAuth'

type ProfileLoadErrorProps = {
  message: string
}

export function ProfileLoadError({ message }: ProfileLoadErrorProps) {
  const { refreshProfile } = useAuth()

  return (
    <section aria-labelledby="profile-error-heading" className="mx-auto max-w-md space-y-4">
      <h1 id="profile-error-heading" className="text-xl font-semibold text-slate-900">
        We could not load your account
      </h1>
      <FormAlert tone="error">{message}</FormAlert>
      <Button type="button" variant="secondary" onClick={refreshProfile}>
        Try again
      </Button>
    </section>
  )
}
