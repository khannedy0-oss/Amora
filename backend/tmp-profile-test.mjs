import fetch from 'node-fetch';

const login = async () => {
  const response = await fetch('http://localhost:4000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'authfix1775911935479', password: 'Password123' }),
  });
  const data = await response.json();
  console.log('login status', response.status);
  console.log(data);
  return data.token;
};

const testProfile = async (token) => {
  const response = await fetch('http://localhost:4000/api/auth/profile', {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` },
  });
  console.log('profile status', response.status);
  console.log(await response.text());
};

const token = await login();
if (token) {
  await testProfile(token);
}
