"""Run only against a disposable test database."""
import json, re, secrets, requests
url = 'http://127.0.0.1:8082/'
email = secrets.token_hex(8)+'@example.org'
credentials = dict(email=email,password=secrets.token_urlsafe(15))

def state(session):
    page = session.get(url+'watchlist.html').text
    data = json.loads(re.search(r'window.pellicule=(.*?)</script>',page).group(1))
    session.headers['X-CSRF'] = data['csrf']
    return data['user']

def post(session, action, code=200, **fields):
    response = session.post(url+'index.php',json=dict(action=action,**fields))
    assert response.status_code == code, (action,response.status_code,response.text)
    return response.json()

one,two = requests.Session(),requests.Session()
post(one,'register',403,**credentials)
assert state(one) is None
post(one,'register',nickname='Test',confirmation=credentials['password'],**credentials)
assert not state(one)['collection']['items']
post(one,'profile',nickname='Yanisse',bio='Films et séries',avatar='🍿')
state(two)
post(two,'login',401,email=email,password='mauvais-mot-de-passe')
post(two,'login',**credentials)
assert state(two)['nickname']=='Yanisse'
film = dict(id='film1',title='Interstellar',status='watched',type='film',favorite=True)
post(one,'save',revision=0,items=[film],playlists=[])
post(two,'save',409,revision=0,items=[],playlists=[])
assert state(two)['collection']['items']==[film]
post(two,'logout')
assert state(two) is None
post(two,'save',401,revision=1,items=[],playlists=[])
print('OK comptes, profil, sauvegarde, conflit, déconnexion et CSRF')
