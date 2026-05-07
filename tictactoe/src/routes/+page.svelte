<script lang="ts">
	type Cell = 'X' | 'O' | null;

	let board: Cell[] = Array(9).fill(null);
	let currentPlayer: 'X' | 'O' = 'X';
	let winner: Cell = null;
	let isDraw = false;

	const WIN_PATTERNS = [
		[0, 1, 2], [3, 4, 5], [6, 7, 8],
		[0, 3, 6], [1, 4, 7], [2, 5, 8],
		[0, 4, 8], [2, 4, 6]
	];

	function checkWinner(b: Cell[]): Cell {
		for (const [a, c, d] of WIN_PATTERNS) {
			if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
		}
		return null;
	}

	function handleClick(i: number) {
		if (board[i] || winner || isDraw) return;
		board[i] = currentPlayer;
		board = [...board];
		winner = checkWinner(board);
		if (!winner) {
			isDraw = board.every((c) => c !== null);
			if (!isDraw) currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
		}
	}

	function reset() {
		board = Array(9).fill(null);
		currentPlayer = 'X';
		winner = null;
		isDraw = false;
	}
</script>

<main>
	<h1>Tic Tac Toe</h1>

	<p class="status">
		{#if winner}
			Player {winner} wins!
		{:else if isDraw}
			It's a draw!
		{:else}
			Player {currentPlayer}'s turn
		{/if}
	</p>

	<div class="board">
		{#each board as cell, i}
			<button
				class="cell"
				class:x={cell === 'X'}
				class:o={cell === 'O'}
				disabled={!!cell || !!winner || isDraw}
				on:click={() => handleClick(i)}
			>
				{cell ?? ''}
			</button>
		{/each}
	</div>

	<button class="reset" on:click={reset}>New Game</button>
</main>

<style>
	:global(body) {
		margin: 0;
		background: #1a1a2e;
	}

	main {
		display: flex;
		flex-direction: column;
		align-items: center;
		font-family: system-ui, sans-serif;
		padding: 2rem;
		min-height: 100vh;
		color: #eee;
	}

	h1 {
		font-size: 2rem;
		margin-bottom: 0.5rem;
		letter-spacing: 0.05em;
	}

	.status {
		font-size: 1.2rem;
		margin-bottom: 1.5rem;
		min-height: 1.8rem;
	}

	.board {
		display: grid;
		grid-template-columns: repeat(3, 100px);
		gap: 4px;
		background: #444;
		border: 4px solid #444;
		border-radius: 4px;
	}

	.cell {
		width: 100px;
		height: 100px;
		font-size: 2.5rem;
		font-weight: bold;
		background: #1a1a2e;
		color: #eee;
		border: none;
		cursor: pointer;
		transition: background 0.1s;
	}

	.cell:hover:not(:disabled) {
		background: #16213e;
	}

	.cell:disabled {
		cursor: default;
	}

	.cell.x {
		color: #e94560;
	}

	.cell.o {
		color: #4fc3f7;
	}

	.reset {
		margin-top: 1.5rem;
		padding: 0.6rem 2rem;
		font-size: 1rem;
		background: #e94560;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
		transition: background 0.15s;
	}

	.reset:hover {
		background: #c73652;
	}
</style>
