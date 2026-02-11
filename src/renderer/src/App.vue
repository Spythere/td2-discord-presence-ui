<template>
  <div class="app-container">
    <div class="logo">
      <img :src="icon" width="70" alt="" />
      <b>
        TD2 DISCORD <br />
        PRESENCE <sup style="font-size: 0.7em">v{{ version }}</sup>
      </b>
    </div>

    <div class="input-actions">
      <div class="input-box">
        <input
          v-if="presenceMode == 'activity'"
          v-model="usernameInputValue"
          type="text"
          placeholder="Wpisz nick..."
          :disabled="isPresenceActive"
          @keydown.enter="onSearchInput"
        />

        <input
          v-else
          v-model="editorInputValue"
          type="text"
          placeholder="Wpisz nazwę scenerii..."
          :disabled="isPresenceActive"
          @keydown.enter="onSearchInput"
        />

        <select name="presence-mode" id="presence-mode" v-model="presenceMode" @change="stopPresence">
          <option value="activity">Online</option>
          <option value="editor">Edytor</option>
        </select>
      </div>

      <div class="action-buttons">
        <button class="action" :disabled="isPresenceActive" @click="onSearchInput">Start</button>
        <button class="action" :disabled="!isPresenceActive" @click="stopPresence">Stop</button>
        <button class="action" @click="resetData">Reset</button>
        <button class="action" @click="exitApp">Wyjdź</button>
      </div>
    </div>

    <div class="presence-status">
      <div class="connection" :data-error="errorMsg != ''" :data-connected="connection">
        <span v-if="errorMsg != ''"> Błąd podczas łączenia z Discordem ({{ errorMsg }}) </span>

        <span v-else-if="connection == 'not-connected'"> Brak połączenia z Discordem </span>

        <b v-else>Połączono z klientem Discorda!</b>
      </div>

      <div class="activity" :data-status="activityType">
        <b v-if="activityType == 'driver'">Wyświetlanie Presence dla maszynisty: {{ activityUser }}</b>

        <b v-else-if="activityType == 'dispatcher'">Wyświetlanie Presence dla dyżurnego: {{ activityUser }}</b>

        <b v-else-if="activityType == 'editor'">
          Wyświetlanie Presence w trybie edytora scenerii: <i>{{ searchedEditorValue }} </i>
        </b>

        <div v-else-if="activityType == 'not-found'">
          Oczekiwanie na gracza <i>{{ searchedUsername }} </i>...
        </div>

        <div v-else>
          Wpisz {{ presenceMode == 'activity' ? 'nick TD2' : 'nazwę edytowanej scenerii' }} i wybierz "Start"!
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, Ref, ref } from 'vue'
import icon from '../../../resources/icon.png'
import { version } from '../../../package.json'
import { ActivityType, Connection, PresenceMode } from '../../shared/types/common'

const usernameInputValue = ref('')
const searchedUsername = ref('')

const editorInputValue = ref('')
const searchedEditorValue = ref('')

const presenceMode = ref<PresenceMode>('activity')

const discordUsername = ref('')
const connection = ref('not-connected') as Ref<Connection>
const activityType = ref('idle') as Ref<ActivityType>
const activityUser = ref('')
const errorMsg = ref('')

const isPresenceActive = computed(() => activityType.value != 'idle')

window.electron.ipcRenderer.on('activity', (_event, args) => {
  console.log('Activity:', args)

  activityType.value = args[0] as ActivityType
  activityUser.value = args[1]

  errorMsg.value = args[2] ?? ''
})

window.electron.ipcRenderer.on('saved-playername', (_event, args) => {
  console.log('Saved player name:', args[0])

  usernameInputValue.value = args[0]
})

window.electron.ipcRenderer.on('saved-editor-value', (_event, args) => {
  console.log('Saved editor mode value:', args[0])

  editorInputValue.value = args[0]
})

window.electron.ipcRenderer.on('connection', (_event, args) => {
  console.log('Connection:', args)

  connection.value = args[0]
  errorMsg.value = args[1] ?? ''
})

window.electron.ipcRenderer.on('discord-username', (_event, args) => {
  console.log('Discord username:', args)

  discordUsername.value = args[0]
})

function onSearchInput() {
  if (presenceMode.value == 'activity') {
    if (usernameInputValue.value.trim() == '') return

    searchedUsername.value = usernameInputValue.value
    window.presence.startPresence(searchedUsername.value, false)
  } else {
    if (editorInputValue.value.trim() == '') return

    searchedEditorValue.value = editorInputValue.value
    window.presence.startPresence(searchedEditorValue.value, true)
  }
}

function resetData() {
  if (presenceMode.value == 'activity') {
    searchedUsername.value = ''
    usernameInputValue.value = ''
  } else {
    searchedEditorValue.value = ''
    editorInputValue.value = ''
  }

  if (connection.value == 'connected') {
    window.presence.resetPresence()
  }
}

function stopPresence() {
  if (connection.value != 'connected') return

  window.presence.resetPresence()
}

function exitApp() {
  window.context.exitApp()
}

function hideApp() {
  window.context.hideApp()
}
</script>

<style scoped>
.app-container {
  text-align: center;
}

.logo {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.5em;
  font-weight: bold;
  font-size: 1.2em;

  margin-bottom: 1em;
}

.input-actions {
  display: flex;
  flex-direction: column;

  margin: 0 auto;
  width: 350px;
  gap: 1em;
}

.input-box {
  display: flex;
  gap: 0.25em;
}

.input-box input {
  width: 100%;
}

.action-buttons {
  display: grid;
  grid-template-columns: repeat(4, 1fr);

  gap: 0.5em;
}

.presence-status {
  min-height: 60px;
  padding: 1em;
  line-height: 2em;
}

.connection[data-connected='connected'] {
  color: limegreen;
}

.connection[data-connected='not-connected'] {
  color: #bbb;
}

.connection[data-connected='error'] {
  color: firebrick;
}

.activity[data-status='driver'] {
  color: springgreen;
}

.activity[data-status='dispatcher'] {
  color: springgreen;
}

.activity[data-status='editor'] {
  color: springgreen;
}

.activity[data-status='not-found'] {
  color: #ddd;
}

.activity[data-status='idle'] {
  color: #ccc;
}
</style>
