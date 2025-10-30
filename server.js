const express = require('express');
const { spawn } = require('child_process');

const app = express();
const port = 4000;

app.get('/user-input', (req, res) => {
    // Notify Termux (if available) that input is requested so the user sees a notification.
    try {
        const notif = spawn('termux-notification', ['--title', 'Input requested', '--content', 'Please switch to the Termux session and enter your input (no timeout)'], {
            // We don't need notification IO; inherit stderr so failures are visible in server logs.
            stdio: ['ignore', 'ignore', 'inherit']
        });
        notif.on('error', (err) => {
            // If termux-notification isn't available (not running on Termux), just warn and continue.
            console.warn('termux-notification not available or failed:', err && err.message ? err.message : err);
        });
    } catch (e) {
        console.warn('Failed to send Termux notification:', e && e.message ? e.message : e);
    }

    // This command will prompt for user input in the terminal where the server is running.
    // It will wait indefinitely (no timeout).
    const command = 'read -p "Please enter your input and press Enter: " && echo "$REPLY"';
    
    // We spawn a bash shell to execute the 'read' command.
    const child = spawn('bash', ['-c', command], {
        // We need to inherit stdin from the parent process so that `read` can receive terminal input.
        // stdout is piped so we can capture the result.
        // stderr is inherited to see any errors in the server console.
        stdio: ['inherit', 'pipe', 'inherit']
    });

    let stdoutData = '';
    child.stdout.on('data', (data) => {
        stdoutData += data.toString();
    });

    child.on('close', (code) => {
        // The `read` command with `-t` flag exits with a non-zero status code on timeout (usually > 128).
        // If the exit code is not 0, we assume it timed out or another error occurred.
        if (code !== 0) {
            res.send('no response provided');
        } else {
            // If successful, send the captured input, trimmed of any trailing newline.
            res.send(stdoutData.trim());
        }
    });

    child.on('error', (err) => {
        // This handles errors in spawning the process itself.
        console.error('Failed to start subprocess.', err);
        res.status(500).send('Internal Server Error');
    });
});

app.listen(port, () => {
    console.log(`Server is running. Open a new terminal and try:`);
    console.log(`curl http://localhost:${port}/user-input`);
});
