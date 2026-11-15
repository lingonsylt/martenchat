<script>
	import { auth } from './remote';
</script>

<div class="absolute top-0 left-0 -z-10 flex h-full w-full items-center justify-center">
	<form {...auth} class="flex w-xs flex-col items-stretch">
		<label>
			<span>Username</span>
			<input {...auth.fields.username.as('text')} />
		</label>
		<label>
			<span>Password</span>
			<input {...auth.fields.password.as('password')} />
		</label>
		<div class="flex gap-4">
			<button class="btn-primary" {...auth.fields.action.as('submit', 'login')}>Login</button>
			<button class="btn-secondary" {...auth.fields.action.as('submit', 'register')}>
				Register
			</button>
		</div>
	</form>
</div>
