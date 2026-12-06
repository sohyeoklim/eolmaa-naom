import React from 'react';
import {Switch,Text,TextInput,View} from 'react-native';
import {s} from '../../../shared/components/workspace-ui';
export function Toggle({title,value,onChange,disabled=false}){return <View style={s.row}><Text style={[s.body,{flex:1}]}>{title}</Text><Switch accessibilityLabel={title} value={!!value} disabled={disabled} onValueChange={onChange}/></View>;}
export function LongField({title,value,onChange,disabled=false}){return <><Text style={s.label}>{title}</Text><TextInput accessibilityLabel={title} multiline editable={!disabled} style={[s.input,{minHeight:140,textAlignVertical:'top'}]} value={value||''} onChangeText={onChange}/></>;}
export function Field({label,value,onChangeText,placeholder,disabled=false}){return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} editable={!disabled} style={s.input} value={String(value??'')} onChangeText={onChangeText} placeholder={placeholder} autoCapitalize="none"/></View>;}
